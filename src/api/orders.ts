import { OrderLine, OrderRecord, PaymentMethod, SourceRefund } from '../types';
import { Coords } from '../utils/location';
import { formatClock, formatDay } from '../utils/time';
import { ApiError, apiFetch } from './client';
import { portionLabel } from './mappers';

/** Shown as the payment label for cash on delivery (nothing has been paid yet). */
export const COD_PAY_LABEL = 'Cash on delivery';

const PAY_LABEL: Record<string, string> = {
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Net banking',
  cod: COD_PAY_LABEL,
  wallet: 'Fengle credits',
};

export const STATUS_STEP: Record<string, number> = {
  placed: 0,
  accepted: 1,
  picked_up: 2,
  on_the_way: 3,
  delivered: 4,
  cancelled: 0,
};

// Order rows come straight from MySQL: DECIMAL columns arrive as strings.
export interface ApiOrder {
  id: number;
  status: string;
  item_total: string | number;
  delivery_fee: string | number;
  cgst_amount: string | number;
  sgst_amount: string | number;
  grand_total: string | number;
  payment_method: string;
  payment_status: string;
  created_at: string;
  /** ISO time until which the order can be cancelled; null once it is no longer 'placed'. */
  cancellable_until?: string | null;
  /** Customer-only: never present on a restaurant/rider/admin read of the same order. */
  delivery_otp?: string | null;
}

export interface ApiPayment {
  id: string;
  amount: number;
  currency: string;
  status: string;
  /** True while Razorpay keys aren't configured: the backend accepts a dummy confirmation. */
  dev_stub?: boolean;
}

export interface PlacedOrder {
  order: ApiOrder;
  payment: ApiPayment | null;
}

export interface PlaceOrderResult {
  /** Set when the backend had to split the cart into two orders. */
  message?: string;
  placed: PlacedOrder[];
}

export async function placeOrderRequest(input: {
  items: Record<string, number>;
  coords: Coords;
  address: string;
  method: PaymentMethod;
  couponCode?: string | null;
  /** Optional hand-over details for the rider; kept apart from the map address. */
  building?: string;
  landmark?: string;
  instructions?: string;
  /** Optional note for the kitchen ("no onion, less spicy"), up to 200 characters; the rider never sees it. */
  kitchenNote?: string;
}): Promise<PlaceOrderResult> {
  const data = await apiFetch<{
    order?: ApiOrder;
    payment?: ApiPayment | null;
    message?: string;
    orders?: PlacedOrder[];
  }>('/orders', {
    method: 'POST',
    timeoutMs: 30000,
    body: {
      items: Object.entries(input.items).map(([id, quantity]) => ({ item_id: Number(id), quantity })),
      delivery_lat: input.coords.lat,
      delivery_lng: input.coords.lng,
      delivery_address: input.address,
      payment_method: input.method,
      ...(input.couponCode ? { coupon_code: input.couponCode } : {}),
      ...(input.building ? { delivery_building: input.building } : {}),
      ...(input.landmark ? { delivery_landmark: input.landmark } : {}),
      ...(input.instructions ? { delivery_instructions: input.instructions } : {}),
      ...(input.kitchenNote ? { special_instructions: input.kitchenNote } : {}),
    },
  });
  if (data.orders) return { message: data.message, placed: data.orders };
  return { placed: [{ order: data.order as ApiOrder, payment: data.payment ?? null }] };
}

export interface RazorpayConfirmation {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export function confirmPaymentRequest(orderId: number | string, confirmation: RazorpayConfirmation) {
  return apiFetch<{ message: string }>(`/orders/${orderId}/confirm-payment`, {
    method: 'POST',
    body: confirmation,
  });
}

// Only valid while Razorpay isn't configured (the backend then accepts any values).
export function confirmDevPayment(orderId: number | string) {
  return confirmPaymentRequest(orderId, {
    razorpay_payment_id: `dev_pay_${orderId}`,
    razorpay_order_id: `dev_order_${orderId}`,
    razorpay_signature: 'dev_signature',
  });
}

export function cancelOrderRequest(orderId: number | string) {
  return apiFetch<{ order?: unknown }>(`/orders/${orderId}/cancel`, { method: 'POST' });
}

export interface OrderStatusPoll {
  status: 'placed' | 'accepted' | 'picked_up' | 'on_the_way' | 'delivered' | 'cancelled';
  cancelled: boolean;
  eta_minutes: number | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  rider_assigned: boolean;
  cancellable_until?: string | null;
}

export function fetchOrderStatus(orderId: number | string) {
  return apiFetch<OrderStatusPoll>(`/orders/${orderId}/status`);
}

// ---------------------------------------------------------------------------
// Reading orders (history + detail) and rating them
// ---------------------------------------------------------------------------

// The list and the detail both spread the raw MySQL row, so ratings, ETA and
// timestamps are snake_case columns in either.
interface ApiSourceRefund {
  id: number | string;
  amount: number | string;
  status: string;
  created_at: string;
  processed_at?: string | null;
  reference?: string | null;
}

const SOURCE_REFUND_STATUSES: SourceRefund['status'][] = ['initiated', 'processed', 'failed'];

function mapSourceRefunds(rows: ApiSourceRefund[] | null | undefined): SourceRefund[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => SOURCE_REFUND_STATUSES.includes(r.status as SourceRefund['status']) && Number(r.amount) > 0)
    .map((r) => ({
      id: String(r.id),
      amount: Number(r.amount),
      status: r.status as SourceRefund['status'],
      createdAt: r.created_at,
      processedAt: r.processed_at ?? null,
      reference: r.reference ?? null,
    }))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

interface ApiOrderRow extends ApiOrder {
  /** Refunds to the original UPI/card, started by a super admin after a support request. */
  source_refunds?: ApiSourceRefund[] | null;
  rider_rating?: number | null;
  rider_rating_comment?: string | null;
  restaurant_rating?: number | null;
  restaurant_rating_comment?: string | null;
  restaurant_rating_skipped?: boolean | number;
  eta_minutes?: number | null;
  picked_up_at?: string | null;
  delivered_at?: string | null;
  preparation_started_at?: string | null;
  ready_at?: string | null;
  category_name?: string;
  /** Rupees taken off by a coupon (the raw order column). */
  coupon_discount_amount?: string | number | null;
  /** Rupees saved on dishes that were on offer; sent by newer backends. */
  offer_savings?: string | number | null;
  categories?: { id: number; name: string }[];
  /** Detail only. */
  rider?: { name: string; phone: string } | null;
}

interface ApiOrderLine {
  item_id: number;
  name: string;
  /** Snapshot of the dish's portion when the order was placed ("3 pc"). */
  portion_label?: string | null;
  portion_value?: number | string | null;
  portion_unit?: string | null;
  quantity: number;
  /** Detail only. */
  unit_price?: string | number;
  /** Detail only: the normal price when an offer was running at placement, else null. */
  list_price?: string | number | null;
  /** Detail only: 'confirmed' | 'dropped_unavailable'. */
  status?: string;
}

export function etaLabelFor(pickedUpAt: string | null | undefined, etaMinutes: number | null | undefined): string | null {
  if (etaMinutes == null || !pickedUpAt) return null;
  const clock = formatClock(new Date(pickedUpAt).getTime() + etaMinutes * 60000);
  return clock ? `Arriving by ${clock}` : null;
}

function mapOrder(row: ApiOrderRow, apiLines: ApiOrderLine[]): OrderRecord {
  const lines: OrderLine[] = apiLines
    .filter((l) => l.status == null || l.status === 'confirmed')
    .map((l) => ({
      id: String(l.item_id),
      name: l.name,
      portion: portionLabel({ portion_label: l.portion_label, quantity_value: l.portion_value, quantity_unit: l.portion_unit }),
      qty: Number(l.quantity),
      unitPrice: l.unit_price == null ? null : Number(l.unit_price),
      listPrice: l.list_price == null ? null : Number(l.list_price),
    }));
  const categoryIds = (row.categories ?? []).map((c) => String(c.id));
  const itemTotal = Number(row.item_total);
  const tax = Number(row.cgst_amount) + Number(row.sgst_amount);
  const couponDiscount =
    row.coupon_discount_amount != null
      ? Number(row.coupon_discount_amount)
      : Math.max(0, Math.round((itemTotal + Number(row.delivery_fee) + tax - Number(row.grand_total)) * 100) / 100);
  const offerSavings =
    row.offer_savings != null
      ? Number(row.offer_savings)
      : lines.reduce((n, l) => n + (l.listPrice != null && l.unitPrice != null ? (l.listPrice - l.unitPrice) * l.qty : 0), 0);
  const createdClock = formatClock(row.created_at);

  return {
    id: String(row.id),
    catId: categoryIds[0] ?? null,
    categoryIds,
    catName: row.category_name || 'Your order',
    prep: '',
    lines,
    subtotal: itemTotal,
    fee: Number(row.delivery_fee),
    tax,
    total: Number(row.grand_total),
    couponDiscount: Number.isFinite(couponDiscount) ? couponDiscount : 0,
    offerSavings: Number.isFinite(offerSavings) ? offerSavings : 0,
    payLabel: PAY_LABEL[row.payment_method] ?? row.payment_method,
    statusStep: STATUS_STEP[row.status] ?? 0,
    placedTime: createdClock ?? '',
    placedDate: formatDay(row.created_at),
    cancellableUntil: row.cancellable_until ? Date.parse(row.cancellable_until) : null,
    deliveryOtp: row.delivery_otp ?? null,
    cancelled: row.status === 'cancelled',
    refunded: row.payment_status === 'refunded',
    sourceRefunds: mapSourceRefunds(row.source_refunds),
    riderRating: row.rider_rating ?? null,
    riderRatingComment: row.rider_rating_comment ?? null,
    restaurantRating: row.restaurant_rating ?? null,
    restaurantRatingComment: row.restaurant_rating_comment ?? null,
    restaurantRatingSkipped: Boolean(row.restaurant_rating_skipped),
    riderName: row.rider?.name ?? '',
    riderPhone: row.rider?.phone ?? '',
    etaLabel: etaLabelFor(row.picked_up_at, row.eta_minutes),
    stepTimes: [createdClock, null, formatClock(row.picked_up_at), null, formatClock(row.delivered_at)],
    preparingAt: row.preparation_started_at ?? null,
    readyAt: row.ready_at ?? null,
  };
}

/** Every order of the signed-in customer, newest first (no prices per line). */
export async function fetchOrders(): Promise<OrderRecord[]> {
  const { orders } = await apiFetch<{ orders: (ApiOrderRow & { items?: ApiOrderLine[] })[] }>('/orders');
  return orders.map((o) => mapOrder(o, o.items ?? []));
}

/**
 * Only the orders still running (not delivered or cancelled; unpaid online orders left out), newest first. Light enough to
 * poll for the Home bar. Null when the server doesn't have this endpoint yet, so the caller can fall back to the full list.
 */
export async function fetchActiveOrders(): Promise<OrderRecord[] | null> {
  try {
    const { orders } = await apiFetch<{ orders: (ApiOrderRow & { items?: ApiOrderLine[] })[] }>('/orders/active', { timeoutMs: 8000 });
    return orders.map((o) => mapOrder(o, o.items ?? []));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** One order in full: line prices, rider and ratings. */
export async function fetchOrderDetail(orderId: string): Promise<OrderRecord> {
  const { order, items } = await apiFetch<{ order: ApiOrderRow; items: ApiOrderLine[] }>(`/orders/${orderId}`);
  return mapOrder(order, items);
}

export function rateRiderRequest(orderId: string, rating: number, comment?: string) {
  return apiFetch<unknown>(`/orders/${orderId}/rate-rider`, {
    method: 'POST',
    body: { rating, ...(comment ? { comment } : {}) },
  });
}

export function rateRestaurantRequest(orderId: string, rating: number, comment?: string) {
  return apiFetch<unknown>(`/orders/${orderId}/rate-restaurant`, {
    method: 'POST',
    body: { rating, ...(comment ? { comment } : {}) },
  });
}

export function skipRestaurantRatingRequest(orderId: string) {
  return apiFetch<unknown>(`/orders/${orderId}/skip-restaurant-rating`, { method: 'POST' });
}
