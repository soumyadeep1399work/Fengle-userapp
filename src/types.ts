// The backend's numeric category id, as a string.
export type CategoryId = string;

export interface Category {
  id: CategoryId;
  name: string;
  blurb: string;
  /** Display string built from the backend's min/max prep minutes, e.g. "35–45 min". */
  prep: string;
  /** Minimum order value for this category. */
  min: number;
  img: string | null;
  /** False when no kitchen near the customer can take an order for this category right now (none in range, all switched off or closed). */
  available: boolean;
  /** Other categories that share a kitchen somewhere — a hint; /cart/quote decides for real. */
  clubPartnerIds: CategoryId[];
}

export interface CategorySection {
  name: string;
  items: Item[];
}

export interface Item {
  id: string;
  categoryId: CategoryId;
  name: string;
  /** The normal price. */
  price: number;
  /** The discounted price while an offer is in force, otherwise null. */
  offerPrice: number | null;
  /** When the running offer ends (ISO); null = no end date or no offer. */
  offerEndsAt: string | null;
  /** What the customer is charged right now: the offer price when there is one, else the normal price. */
  effectivePrice: number;
  veg: boolean;
  desc: string;
  imageUrl: string | null;
  /** How much food one unit is, e.g. "3 pc" or "500 gm"; null when the kitchen hasn't set it. */
  portion: string | null;
  /** null until at least one delivered order containing it has been rated. */
  avgRating: number | null;
  ratingCount: number;
  /** False when no kitchen can take this dish right now (kitchen offline, outside its hours, or the dish switched off). */
  available: boolean;
  /** Why it can't be ordered: 'kitchen_offline' | 'kitchen_closed' | 'item_disabled'; null when available. */
  unavailableReason: string | null;
}

// Mirrors the flatboard's own cart shape exactly: one active category, an
// optional clubbed-in second category (same kitchen), and a flat item->qty
// map. Only one order can be in progress at a time.
export interface CartState {
  cat: CategoryId | null;
  club: CategoryId | null;
  items: Record<string, number>;
}

export type AddMode = 'ok' | 'club' | 'lock';

export type PendingAdd = { id: string; cat: CategoryId; name: string } | null;

export type SheetKind = 'lock' | 'club' | 'addr' | null;

export type PaymentMethod = 'upi' | 'card' | 'cod' | 'wallet';

export type OrderStatusStep = 'placed' | 'accepted' | 'picked_up' | 'on_the_way' | 'delivered';

export interface OrderLine {
  /** Backend item id. */
  id: string;
  name: string;
  qty: number;
  /** Portion at the time of ordering ("3 pc"); null when not set. */
  portion: string | null;
  /** Price charged per unit at the time of ordering; null when only the order list (no prices) has been loaded. */
  unitPrice: number | null;
  /** The normal price that day when an offer was running (so it can be shown struck through); otherwise null. */
  listPrice: number | null;
}

/** Money sent back to the original UPI/card. Fengle credits of the same amount were taken back when it started. */
export interface SourceRefund {
  id: string;
  amount: number;
  /** 'failed' means the credits were put back automatically. */
  status: 'initiated' | 'processed' | 'failed';
  createdAt: string;
  processedAt: string | null;
  /** Razorpay's refund id, for the customer's bank if they ask. */
  reference: string | null;
}

export interface OrderRecord {
  id: string;
  catId: CategoryId | null;
  /** All categories in the order (two for a clubbed order), in the order they were added. */
  categoryIds: CategoryId[];
  /** "Bengali" or "Bengali + Chinese (Indo)". */
  catName: string;
  /** Usual prep time; only known for an order placed in this session. */
  prep: string;
  lines: OrderLine[];
  subtotal: number;
  fee: number;
  tax: number;
  total: number;
  payLabel: string;
  statusStep: number; // 0-4
  placedTime: string;
  /** Short date for lists: "Today" or "21 Aug". */
  placedDate: string;
  /** Server-time (ms) until which the order can still be cancelled; null once it's accepted, cancelled or delivered. */
  cancellableUntil: number | null;
  /** 4-digit code shown to the customer, read aloud to the rider at drop-off; null once delivered/cancelled or for orders placed before this existed. */
  deliveryOtp: string | null;
  cancelled: boolean;
  /** True once a cancelled/failed order's payment has been refunded. */
  refunded: boolean;
  /** Refunds a super admin sent back to the UPI/card used for this order (after a support request), oldest first. */
  sourceRefunds: SourceRefund[];
  riderRating: number | null;
  /** Free-text collected only when riderRating is 1-2, so a bad rating always
   * comes with a reason. */
  riderRatingComment: string | null;
  /** General rating for the kitchen behind this order's category — the user
   * never sees a restaurant name/identity, only the category ("Bengali",
   * "Biryani", ...); admin-side tooling maps it to the actual restaurant. */
  restaurantRating: number | null;
  /** Free-text collected only when restaurantRating is 1-2. */
  restaurantRatingComment: string | null;
  /** Rupees taken off by a coupon on this order. */
  couponDiscount: number;
  /** Rupees saved on this order by dishes that were on offer. */
  offerSavings: number;
  /** True once the user has explicitly dismissed the post-delivery rating
   * prompt without rating — unblocks placing another order, but the rating
   * can still be given later from Order History / Order Status. */
  restaurantRatingSkipped: boolean;
  /** Empty until a rider has been assigned. */
  riderName: string;
  riderPhone: string;
  /** "Arriving by 8:52 PM" once the backend has set the one-time ETA; null until then. */
  etaLabel: string | null;
  /** Clock time per tracker step (placed, accepted, picked up, on the way, delivered); null where the backend has no timestamp. */
  stepTimes: (string | null)[];
  /** The kitchen's "Start preparing" and "Mark ready" taps (raw server times); null or absent until tapped. */
  preparingAt?: string | null;
  readyAt?: string | null;
}

export interface Address {
  id: string;
  label: string;
  /** Short locality shown compactly on Home, e.g. "Salt Lake, Sector V". */
  area: string;
  detail: string;
  isDefault: boolean;
  lat: number;
  lng: number;
}

export interface Profile {
  id: number;
  name: string | null;
  phone: string;
  email: string | null;
  photoUrl: string | null;
  vegOnly: boolean;
  walletBalance: number;
  notificationPrefs: { orderUpdates: boolean; promotions: boolean };
  /** True until the one-time terms & conditions acceptance is done; absent on an older backend, so this defaults to false (fail open). */
  agreementRequired: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'flat' | 'percent';
  discountValue: number;
  /** Cap on the discount amount; only meaningful for a percent coupon. */
  maxDiscountAmount: number | null;
  minOrderValue: number;
  /** ISO string; null means no expiry set. */
  validUntil: string | null;
  /** Optional terms written in the admin panel, one per line; null until the backend sends them. */
  terms: string | null;
  /** True once this customer has used up their allowance on this coupon. */
  alreadyUsed: boolean;
}

export interface WalletEntry {
  id: string;
  label: string;
  sub: string;
  sign: '+' | '−';
  amount: number;
}

export type HistoryBadgeTone = 'active' | 'done' | 'refunded' | 'cancelled';

export type SupportCategory = 'order_issue' | 'missing_item' | 'payment_failed' | 'refund' | 'delivery_delay' | 'general';
export type SupportStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportTicket {
  id: string;
  /** The complaint number shown to the customer, e.g. "FSP-000123". */
  reference: string;
  category: SupportCategory;
  orderId: string | null;
  message: string;
  status: SupportStatus;
  /** The reply written by the Fengle team when resolving; null until then. */
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}
