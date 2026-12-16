import type { Invoice } from '@/api/invoices';

export function getFacilitiesDefaultBranch(invoices: Invoice[], branches: { branch_id: number }[]) {
  const latest = invoices.filter(invoice => invoice.status === 'Đã thanh toán'
    && invoice.lines.some(line => !!line.plan_code)
    && branches.some(branch => branch.branch_id === invoice.branch_id))
    .sort((a, b) => (b.paid_at ?? b.created_at).localeCompare(a.paid_at ?? a.created_at)
      || b.invoice_id - a.invoice_id)[0];
  return latest?.branch_id ?? 0;
}
