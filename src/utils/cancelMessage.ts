import { COD_PAY_LABEL } from '../api/orders';
import { OrderRecord } from '../types';

/** What the "Cancel order" box says about the customer's money. Refunds always go to Fengle credits. */
export function cancelMessageFor(order: OrderRecord): string {
  return order.payLabel === COD_PAY_LABEL
    ? 'This order will be cancelled.'
    : 'This order will be cancelled and any payment added to your Fengle credits.';
}
