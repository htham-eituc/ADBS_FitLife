import { request } from './http';

export type PaymentMethod = 'Tiền mặt' | 'Chuyển khoản' | 'Mô phỏng';
export type InvoiceMember = {
  member_id: number;
  full_name: string;
  phone: string;
  email: string;
  tier_name: string;
  discount_pct: number;
};
export type InvoiceLineInput = {
  product_id?: number;
  plan_code?: string;
  quantity: number;
};
export type InvoiceInput = {
  branch_id: number;
  member_id?: number;
  member_phone?: string;
  lines: InvoiceLineInput[];
};
export type InvoiceLine = InvoiceLineInput & {
  line_no: number;
  name: string;
  unit_price: number;
};
export type Invoice = {
  invoice_id: number;
  member_id: number;
  member_name: string;
  phone: string;
  email: string;
  branch_id: number;
  branch_name: string;
  staff_name: string;
  tier_name: string;
  created_at: string;
  paid_at: string | null;
  status: 'Chờ thanh toán' | 'Đã thanh toán';
  payment_method: string | null;
  subtotal: number;
  discount: number;
  total: number;
  lines: InvoiceLine[];
  payments: { txn_id: number; amount: number; result: string; txn_time: string }[];
};
export type PaymentConfirmationResult = {
  outcome: 'paid' | 'already_paid' | 'price_changed' | 'failed';
  tier_upgrade: {old_tier:string;new_tier:string}|null;
  invoice: Invoice;
};

function notifyChanged() {
  window.dispatchEvent(new Event('fitlife:catalog-changed'));
  window.dispatchEvent(new Event('fitlife:products-changed'));
}

async function createInvoice(input: InvoiceInput) {
  const invoice = await request<Invoice>('/invoices', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  notifyChanged();
  return invoice;
}

async function confirmPayment(invoice: Invoice, method: PaymentMethod, cashReceived?:number, simulatedResult?:'success'|'failure') {
  const result = await request<PaymentConfirmationResult>(`/invoices/${invoice.invoice_id}/confirm-payment`, {
    method: 'POST',
    body: JSON.stringify({
      method,
      // The confirmation form records receipt of the full displayed total.
      cash_received: method === 'Tiền mặt' ? (cashReceived ?? invoice.total) : undefined,
      simulated_result: simulatedResult,
      expected_total: invoice.total,
      expected_prices: invoice.lines.map(line => ({ line_no: line.line_no, unit_price: line.unit_price })),
    }),
  });
  notifyChanged();
  return result;
}

export const invoiceApi = { create: createInvoice, confirmPayment };
