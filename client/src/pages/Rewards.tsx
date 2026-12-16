import { useState } from 'react';
import { useActiveMember } from '@/data/member-characters';
import { useResource } from '@/hooks/use-resource';
import type { Loyalty } from '@/api/reports';
import type { Invoice } from '@/api/invoices';
import { PageHeading, InfoTable, InfoCell } from '@/components/shared/MemberPage';
import { ResourceState } from '@/components/shared/CatalogForm';
import { SectionCard, StatCard } from '@/components/shared/StaffPage';
import SavedInvoiceDetails from '@/components/shared/SavedInvoiceDetails';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress-bar';
import { money, formatDate } from '@/data/member';
export default function Rewards(){
 const member=useActiveMember()!;
 const [year,setYear]=useState(String(new Date().getFullYear()));
 const [selected,setSelected]=useState<number|null>(null);
 const data=useResource<Loyalty>('/loyalty?member_id='+Number(member.id.replace(/^HV/,''))+'&year='+year);
 const invoices=useResource<Invoice[]>('/invoices?member_phone='+encodeURIComponent(member.phone));
 const d=data.data;
 return <div className="space-y-6">
  <PageHeading title="Điểm thưởng và hạng hội viên" description="Điểm và hạng được tính từ các khoản thanh toán đã ghi nhận trong năm."/>
  <div className="flex items-center gap-3"><label htmlFor="loyalty-year" className="text-sm font-medium">Năm</label><Input id="loyalty-year" className="w-28" type="number" min="1" max="9998" value={year} onChange={e=>setYear(e.target.value)}/></div>
  <ResourceState loading={data.loading} error={data.error} onRetry={data.reload}/>
  {d&&<>
   <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Điểm tích lũy" value={d.member.points}/><StatCard label="Chi tiêu trong năm" value={money(d.member.spending)}/><StatCard label="Hạng hội viên" value={d.member.tier_name}/></div>
   <SectionCard title="Tiến độ lên hạng">{d.member.next_threshold!==null?<div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><p>Còn {money(Math.max(0,d.member.next_threshold-d.member.spending))} để đạt hạng {d.member.next_tier}.</p><p className="text-sm text-gray-500">Mốc tiếp theo: {money(d.member.next_threshold)}</p></div><Progress aria-label="Tiến độ lên hạng" value={Math.min(100,d.member.spending/d.member.next_threshold*100)}/></div>:<p>Bạn đang ở hạng cao nhất.</p>}</SectionCard>
   <SectionCard title="Quyền lợi theo hạng"><InfoTable headers={['Hạng hội viên','Mức chi tiêu năm','Ưu đãi']}>{d.tiers.map(t=><tr key={t.tier_id}><InfoCell>{t.tier_name}</InfoCell><InfoCell>{money(t.min_annual_spend)}</InfoCell><InfoCell>{t.discount_pct}%</InfoCell></tr>)}</InfoTable></SectionCard>
   <SectionCard title="Lịch sử tích điểm"><InfoTable headers={['Ngày','Chi nhánh','Điểm','Hóa đơn']}>{d.history.map(h=><tr key={h.txn_id}><InfoCell>{formatDate(h.created_at)}</InfoCell><InfoCell>{h.branch_name}</InfoCell><InfoCell>{h.points}</InfoCell><InfoCell><Button variant="outline" onClick={()=>setSelected(h.invoice_id)}>HD{h.invoice_id}</Button></InfoCell></tr>)}</InfoTable>{!d.history.length&&<p className="py-4 text-sm text-gray-500">Chưa có điểm được ghi nhận trong năm này.</p>}</SectionCard>
  </>}
  <ResourceState loading={invoices.loading} error={invoices.error} onRetry={invoices.reload}/>
  <SavedInvoiceDetails invoice={invoices.data?.find(i=>i.invoice_id===selected)??null} onClose={()=>setSelected(null)}/>
 </div>;
}
