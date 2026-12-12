import { useState } from 'react';
import type { Options } from '@/api/catalog';
import type { Invoice } from '@/api/invoices';
import { useResource } from '@/hooks/use-resource';
import { useActiveMember } from '@/data/member-characters';
import { PageHeading, InfoTable, InfoCell } from '@/components/shared/MemberPage';
import { ResourceState } from '@/components/shared/CatalogForm';
import SavedInvoiceDetails from '@/components/shared/SavedInvoiceDetails';
import { Button } from '@/components/ui/button';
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
    <div className="flex flex-wrap gap-4"><label>Branch<select value={branch} onChange={e=>setBranch(e.target.value)}><option value="">All branches</option>{branches.data?.branches.map(b=><option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}</select></label><label>Created from<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Through<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All</option><option value="Chờ thanh toán">Pending</option><option value="Đã thanh toán">Paid</option></select></label></div>
    <ResourceState loading={invoices.loading} error={invoices.error} onRetry={invoices.reload}/>
    <InfoTable headers={['Mã hóa đơn','Ngày lập','Chi nhánh','Tổng tiền','Trạng thái','Thao tác']}>
      {(invoices.data??[]).map(invoice=><tr key={invoice.invoice_id}><InfoCell>HD{invoice.invoice_id}</InfoCell><InfoCell>{formatDate(invoice.created_at)}</InfoCell><InfoCell>{invoice.branch_name}</InfoCell><InfoCell>{money(invoice.total)}</InfoCell><InfoCell>{invoice.status}</InfoCell><InfoCell><Button size="sm" variant="outline" onClick={()=>setSelected(invoice)}>Xem</Button></InfoCell></tr>)}
    </InfoTable>
    {!invoices.loading&&!invoices.error&&!invoices.data?.length&&<p>Chưa có hóa đơn.</p>}
    <h2>Payment transaction history</h2>
    <InfoTable headers={['Transaction','Invoice','Date','Amount','Result','Method']}>
      {(invoices.data??[]).flatMap(i=>i.payments.map(p=><tr key={p.txn_id}><InfoCell>{p.txn_id}</InfoCell><InfoCell><Button variant="outline" onClick={()=>setSelected(i)}>#{i.invoice_id}</Button></InfoCell><InfoCell>{formatDate(p.txn_time)}</InfoCell><InfoCell>{money(p.amount)}</InfoCell><InfoCell>{p.result}</InfoCell><InfoCell>{i.payment_method??'-'}</InfoCell></tr>))}
    </InfoTable>
    <SavedInvoiceDetails invoice={selected} onClose={()=>setSelected(null)}/>
  </div>;
}
