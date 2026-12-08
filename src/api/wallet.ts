import { WalletEntry } from '../types';
import { formatDay } from '../utils/time';
import { apiFetch } from './client';

interface ApiLedgerRow {
  id: number;
  entry_type: 'credit' | 'debit';
  amount: string | number;
  reason: string;
  related_order_id: number | null;
  notes: string | null;
  created_at: string;
}

// A customer's ledger only ever holds refunds, payments and adjustments; the
// rider-side reasons (COD collection, settlements) are mapped defensively.
function labelFor(row: ApiLedgerRow): string {
  switch (row.reason) {
    case 'order_refund':
      return 'Refund';
    case 'order_payment':
      return 'Credits used';
    case 'refund_to_source':
      return 'Sent to your UPI / card';
    case 'refund_to_source_reversed':
      return 'Refund returned to credits';
    case 'manual_adjustment':
      return row.entry_type === 'credit' ? 'Credits added' : 'Adjustment';
    default:
      return row.entry_type === 'credit' ? 'Credit' : 'Debit';
  }
}

function mapEntry(row: ApiLedgerRow): WalletEntry {
  const day = formatDay(row.created_at);
  return {
    id: String(row.id),
    label: labelFor(row),
    sub: row.related_order_id ? `Order #PL-${row.related_order_id} · ${day}` : day,
    sign: row.entry_type === 'credit' ? '+' : '−',
    amount: Number(row.amount),
  };
}

export async function fetchWalletBalance(): Promise<number> {
  const { balance } = await apiFetch<{ balance: number | string }>('/wallet/balance');
  return Number(balance);
}

/** Newest first. */
export async function fetchWalletLedger(limit = 50, offset = 0): Promise<WalletEntry[]> {
  const { ledger } = await apiFetch<{ ledger: ApiLedgerRow[] }>('/wallet/ledger', { query: { limit, offset } });
  return ledger.map(mapEntry);
}

export interface WalletSummary {
  balance: number;
  /** Total credits ever added (refunds, goodwill). */
  received: number;
  /** Total credits ever spent on orders. */
  used: number;
  entries: WalletEntry[];
}

const PAGE = 100;
const MAX_PAGES = 10;

/** Balance plus lifetime received/used, worked out from the full ledger (the API has no totals). */
export async function fetchWalletSummary(): Promise<WalletSummary> {
  const balance = await fetchWalletBalance();
  const entries: WalletEntry[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const rows = await fetchWalletLedger(PAGE, page * PAGE);
    entries.push(...rows);
    if (rows.length < PAGE) break;
  }
  const received = entries.filter((e) => e.sign === '+').reduce((n, e) => n + e.amount, 0);
  const used = entries.filter((e) => e.sign !== '+').reduce((n, e) => n + e.amount, 0);
  return { balance, received, used, entries };
}
