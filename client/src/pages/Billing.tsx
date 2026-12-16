import { useState } from 'react';
import type { Options } from '@/api/catalog';
import type { Invoice } from '@/api/invoices';
import { useResource } from '@/hooks/use-resource';
import { useActiveMember } from '@/data/member-characters';
import { PageHeading, InfoTable, InfoCell } from '@/components/shared/MemberPage';
import { CatalogField, ResourceState } from '@/components/shared/CatalogForm';
import SavedInvoiceDetails from '@/components/shared/SavedInvoiceDetails';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { selectControlClass } from '@/components/ui/form-styles';
import { money, formatDate } from '@/data/member';
export default function Billing() {
  const member=useActiveMember()!;
  const branches=useResource<Options>('/catalog/options');
  const [branch,setBranch]=useState('');
  const [from,setFrom]=useState(''); const [to,setTo]=useState(''); const [status,setStatus]=useState('');
  const invoices=useResource<Invoice[]>('/invoices?member_phone='+encodeURIComponent(member.phone.replace(/[\s.-]/g,''))+(branch?'&branch_id='+branch:'')+(from?'&from='+from:'')+(to?'&to='+to:'')+(status?'&status='+encodeURIComponent(status):''));
  const [selected,setSelected]=useState<Invoice|null>(null);
  return <div className="space-y-6">
    <PageHeading title="Hóa đơn" description="Theo dõi hóa đơn đã lưu và trạng thái thanh toán tại chi nhánh."/>
    <div className="grid gap-4 rounded-2xl bg-[#F7F7F7] p-4 sm:grid-cols-2 xl:grid-cols-4">
      <CatalogField label="Chi nhánh" id="billing-branch"><select id="billing-branch" className={selectControlClass} value={branch} onChange={e=>setBranch(e.target.value)}><option value="">Tất cả chi nhánh</option>{branches.data?.branches.map(b=><option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}</select></CatalogField>
      <CatalogField label="Từ ngày lập" id="billing-from"><Input id="billing-from" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></CatalogField>
      <CatalogField label="Đến ngày lập" id="billing-to"><Input id="billing-to" type="date" value={to} onChange={e=>setTo(e.target.value)}/></CatalogField>
      <CatalogField label="Trạng thái" id="billing-status"><select id="billing-status" className={selectControlClass} value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tất cả trạng thái</option><option value="Chờ thanh toán">Chờ thanh toán</option><option value="Đã thanh toán">Đã thanh toán</option></select></CatalogField>
    </div>
    <ResourceState loading={invoices.loading} error={invoices.error} onRetry={invoices.reload}/>
    <InfoTable headers={['Mã hóa đơn','Ngày lập','Chi nhánh','Tổng tiền','Trạng thái','Thao tác']}>
      {(invoices.data??[]).map(invoice=><tr key={invoice.invoice_id}><InfoCell>HD{invoice.invoice_id}</InfoCell><InfoCell>{formatDate(invoice.created_at)}</InfoCell><InfoCell>{invoice.branch_name}</InfoCell><InfoCell>{money(invoice.total)}</InfoCell><InfoCell>{invoice.status}</InfoCell><InfoCell><Button size="sm" variant="outline" onClick={()=>setSelected(invoice)}>Xem</Button></InfoCell></tr>)}
    </InfoTable>
    {!invoices.loading&&!invoices.error&&!invoices.data?.length&&<p>Chưa có hóa đơn.</p>}
    <h2 className="text-xl font-semibold">Lịch sử giao dịch thanh toán</h2>
    <InfoTable headers={['Mã giao dịch','Hóa đơn','Ngày giao dịch','Số tiền','Kết quả','Phương thức']}>
      {(invoices.data??[]).flatMap(i=>i.payments.map(p=><tr key={p.txn_id}><InfoCell>{p.txn_id}</InfoCell><InfoCell><Button variant="outline" onClick={()=>setSelected(i)}>#{i.invoice_id}</Button></InfoCell><InfoCell>{formatDate(p.txn_time)}</InfoCell><InfoCell>{money(p.amount)}</InfoCell><InfoCell>{p.result}</InfoCell><InfoCell>{i.payment_method??'-'}</InfoCell></tr>))}
    </InfoTable>
    <SavedInvoiceDetails invoice={selected} onClose={()=>setSelected(null)}/>
  </div>;
}
