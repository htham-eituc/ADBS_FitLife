import { useState } from 'react';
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
  const invoices=useResource<Invoice[]>('/invoices?member_phone='+encodeURIComponent(member.phone.replace(/[\s.-]/g,'')));
  const [selected,setSelected]=useState<Invoice|null>(null);
  return <div className="space-y-6">
    <PageHeading title="Hóa đơn" description="Theo dõi hóa đơn đã lưu và trạng thái thanh toán tại chi nhánh."/>
    <ResourceState loading={invoices.loading} error={invoices.error} onRetry={invoices.reload}/>
    <InfoTable headers={['Mã hóa đơn','Ngày lập','Chi nhánh','Tổng tiền','Trạng thái','Thao tác']}>
      {(invoices.data??[]).map(invoice=><tr key={invoice.invoice_id}><InfoCell>HD{invoice.invoice_id}</InfoCell><InfoCell>{formatDate(invoice.created_at)}</InfoCell><InfoCell>{invoice.branch_name}</InfoCell><InfoCell>{money(invoice.total)}</InfoCell><InfoCell>{invoice.status}</InfoCell><InfoCell><Button size="sm" variant="outline" onClick={()=>setSelected(invoice)}>Xem</Button></InfoCell></tr>)}
    </InfoTable>
    {!invoices.loading&&!invoices.error&&!invoices.data?.length&&<p>Chưa có hóa đơn.</p>}
    <SavedInvoiceDetails invoice={selected} onClose={()=>setSelected(null)}/>
  </div>;
}
