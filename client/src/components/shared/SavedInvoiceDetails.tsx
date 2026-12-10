import type { Invoice } from '@/api/invoices';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { InfoTable, InfoCell } from './MemberPage';
import InfoField from './InfoField';
import { money, formatDate } from '@/data/member';

export function SavedInvoiceContent({ invoice }: { invoice: Invoice }) {
  return <div className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2">
      <InfoField label="Hội viên" value={`${invoice.member_name} — ${invoice.phone}`} />
      <InfoField label="Chi nhánh" value={invoice.branch_name} />
      <InfoField label="Ngày lập" value={formatDate(invoice.created_at)} />
      <InfoField label="Trạng thái" value={invoice.status} />
    </div>
    <InfoTable headers={['Mã mặt hàng','Tên','Số lượng','Đơn giá','Thành tiền']}>
      {invoice.lines.map(line=><tr key={line.line_no}>
        <InfoCell>{line.product_id??line.plan_code}</InfoCell><InfoCell>{line.name}</InfoCell>
        <InfoCell>{line.quantity}</InfoCell><InfoCell>{money(line.unit_price)}</InfoCell><InfoCell>{money(line.unit_price*line.quantity)}</InfoCell>
      </tr>)}
    </InfoTable>
    <InfoField label={`Ưu đãi ${invoice.tier_name}`} value={money(invoice.discount)} />
    <InfoField label={invoice.status==='Đã thanh toán'?'Đã thanh toán':'Cần thanh toán'} value={money(invoice.total)} />
    {invoice.payment_method&&<InfoField label="Hình thức thanh toán" value={invoice.payment_method}/>}
    {!!invoice.payments.length&&<InfoTable headers={['Lần xác nhận','Số tiền','Kết quả']}>
      {invoice.payments.map(payment=><tr key={payment.txn_id}><InfoCell>{payment.txn_id}</InfoCell><InfoCell>{money(payment.amount)}</InfoCell><InfoCell>{payment.result}</InfoCell></tr>)}
    </InfoTable>}
  </div>;
}

export default function SavedInvoiceDetails({ invoice,onClose }: { invoice:Invoice|null; onClose:()=>void }) {
  return <Dialog open={!!invoice} onOpenChange={open=>{if(!open)onClose();}}>
    <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-4xl">
      <DialogHeader><DialogTitle>Hóa đơn #{invoice?.invoice_id}</DialogTitle><DialogDescription>{invoice?.status}</DialogDescription></DialogHeader>
      {invoice&&<SavedInvoiceContent invoice={invoice}/>}
    </DialogContent>
  </Dialog>;
}
