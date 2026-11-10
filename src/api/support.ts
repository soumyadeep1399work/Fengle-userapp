import { SupportCategory, SupportStatus, SupportTicket } from '../types';
import { apiFetch } from './client';

interface ApiTicket {
  id: number | string;
  reference: string;
  category: string;
  order_id?: number | string | null;
  message: string;
  status: string;
  resolution_note?: string | null;
  created_at: string;
  updated_at?: string | null;
  resolved_at?: string | null;
}

const CATEGORIES: SupportCategory[] = ['order_issue', 'missing_item', 'payment_failed', 'refund', 'delivery_delay', 'general'];
const STATUSES: SupportStatus[] = ['open', 'in_progress', 'resolved'];

function mapTicket(t: ApiTicket): SupportTicket {
  return {
    id: String(t.id),
    reference: t.reference,
    category: (CATEGORIES as string[]).includes(t.category) ? (t.category as SupportCategory) : 'general',
    orderId: t.order_id == null ? null : String(t.order_id),
    message: t.message,
    status: (STATUSES as string[]).includes(t.status) ? (t.status as SupportStatus) : 'open',
    resolutionNote: t.resolution_note?.trim() ? t.resolution_note : null,
    createdAt: t.created_at,
    resolvedAt: t.resolved_at ?? null,
  };
}

export async function createTicket(input: { category: SupportCategory; orderId?: string | null; message: string }): Promise<SupportTicket> {
  const { ticket } = await apiFetch<{ ticket: ApiTicket }>('/support/tickets', {
    method: 'POST',
    body: {
      category: input.category,
      message: input.message.trim(),
      ...(input.orderId ? { order_id: Number(input.orderId) } : {}),
    },
  });
  return mapTicket(ticket);
}

/** The signed-in customer's complaints, newest first. */
export async function fetchMyTickets(): Promise<SupportTicket[]> {
  const { tickets } = await apiFetch<{ tickets: ApiTicket[] }>('/support/tickets');
  return tickets.map(mapTicket);
}

export async function fetchTicket(id: string): Promise<SupportTicket> {
  const { ticket } = await apiFetch<{ ticket: ApiTicket }>(`/support/tickets/${encodeURIComponent(id)}`);
  return mapTicket(ticket);
}
