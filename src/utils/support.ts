import { SupportCategory, SupportStatus } from '../types';
import { colors } from '../theme';

export const SUPPORT_CATEGORIES: { id: SupportCategory; label: string; sub: string }[] = [
  { id: 'order_issue', label: 'Order complaint', sub: 'Something went wrong with my order' },
  { id: 'missing_item', label: 'Missing or wrong food', sub: 'An item was missing or incorrect' },
  { id: 'payment_failed', label: 'Payment failure', sub: 'Money was deducted or payment failed' },
  { id: 'refund', label: 'Refund problem', sub: 'I haven’t received my refund' },
  { id: 'delivery_delay', label: 'Delivery delay', sub: 'My order is late' },
  { id: 'general', label: 'General enquiry', sub: 'Anything else you’d like to ask' },
];

export function categoryLabel(c: SupportCategory): string {
  return SUPPORT_CATEGORIES.find((x) => x.id === c)?.label ?? 'General enquiry';
}

export function statusLabel(s: SupportStatus): string {
  return s === 'resolved' ? 'Resolved' : s === 'in_progress' ? 'In progress' : 'Received';
}

export function statusColors(s: SupportStatus): { bg: string; fg: string } {
  if (s === 'resolved') return { bg: colors.vegTintBg, fg: colors.veg };
  if (s === 'in_progress') return { bg: colors.primaryTint, fg: colors.primaryMid };
  return { bg: colors.greyChipBg, fg: colors.bodyMuted };
}

export function orderRef(orderId: string): string {
  return `#PL-${orderId}`;
}
