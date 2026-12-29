import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import type { Invoice } from '@/api/invoices';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/api/http', () => ({ request }));
import { invoiceApi } from '@/api/invoices';

const require = createRequire(import.meta.url);
const { validatePaymentConfirmation } = require('../src/validators/invoiceValidator');
const invoice = {
  invoice_id: 7, total: 120000,
  lines: [{ line_no: 1, unit_price: 60000, quantity: 2 }],
} as Invoice;

function sentPayment() {
  return JSON.parse(request.mock.calls[0][1].body);
}

beforeEach(() => {
  request.mockReset();
  request.mockResolvedValue({ outcome: 'paid', invoice });
  vi.stubGlobal('window', { dispatchEvent: vi.fn() });
});

describe('Cash payment request', () => {
  it('sends the displayed total when confirming cash without a separate received amount', async () => {
    await invoiceApi.confirmPayment(invoice, 'Tiền mặt');
    expect(request.mock.calls[0][0]).toBe('/invoices/7/confirm-payment');
    expect(sentPayment().cash_received).toBe(invoice.total);
    expect(validatePaymentConfirmation(sentPayment()).error).toBeNull();
  });

  it.each([0, 100000, 150000])('preserves an explicit cash amount of %s', async cash => {
    await invoiceApi.confirmPayment(invoice, 'Tiền mặt', cash);
    expect(sentPayment().cash_received).toBe(cash);
    expect(validatePaymentConfirmation(sentPayment()).error).toBeNull();
  });

  it('keeps bank transfers valid without a cash amount', async () => {
    await invoiceApi.confirmPayment(invoice, 'Chuyển khoản');
    expect(sentPayment()).not.toHaveProperty('cash_received');
    expect(validatePaymentConfirmation(sentPayment()).error).toBeNull();
  });

  it('uses the updated total after a price change', async () => {
    await invoiceApi.confirmPayment({ ...invoice, total: 140000 }, 'Tiền mặt');
    expect(sentPayment().cash_received).toBe(140000);
    expect(sentPayment().expected_total).toBe(140000);
  });
});
