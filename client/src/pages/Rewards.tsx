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
import { money, formatDate } from '@/data/member';
export default function Rewards(){
 const member=useActiveMember()!;
 const [year,setYear]=useState(String(new Date().getFullYear()));
 const [selected,setSelected]=useState<number|null>(null);
 const data=useResource<Loyalty>('/loyalty?member_id='+Number(member.id.replace(/^HV/,''))+'&year='+year);
 const invoices=useResource<Invoice[]>('/invoices?member_phone='+encodeURIComponent(member.phone));
 const d=data.data;
 return <div className="space-y-6">
  <PageHeading title="Points and membership tier" description="Based on recorded payments and annual spending. Existing earning rules are unchanged."/>
  <label>Year<input className="ml-3 rounded border p-2" type="number" min="1" max="9998" value={year} onChange={e=>setYear(e.target.value)}/></label>
  <ResourceState loading={data.loading} error={data.error} onRetry={data.reload}/>
  {d&&<>
   <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Points" value={d.member.points}/><StatCard label="Annual spending" value={money(d.member.spending)}/><StatCard label="Tier" value={d.member.tier_name}/></div>
   <SectionCard title="Tier progress">{d.member.next_threshold!==null?<><p>{money(Math.max(0,d.member.next_threshold-d.member.spending))} to {d.member.next_tier}</p><progress aria-label="Progress toward next tier" className="w-full" max={d.member.next_threshold} value={d.member.spending}/></>:<p>Highest tier reached.</p>}</SectionCard>
   <SectionCard title="Membership benefits"><InfoTable headers={['Tier','Annual spending','Discount']}>{d.tiers.map(t=><tr key={t.tier_id}><InfoCell>{t.tier_name}</InfoCell><InfoCell>{money(t.min_annual_spend)}</InfoCell><InfoCell>{t.discount_pct}%</InfoCell></tr>)}</InfoTable></SectionCard>
   <SectionCard title="Points history"><InfoTable headers={['Date','Branch','Points','Invoice']}>{d.history.map(h=><tr key={h.txn_id}><InfoCell>{formatDate(h.created_at)}</InfoCell><InfoCell>{h.branch_name}</InfoCell><InfoCell>{h.points}</InfoCell><InfoCell><Button variant="outline" onClick={()=>setSelected(h.invoice_id)}>#{h.invoice_id}</Button></InfoCell></tr>)}</InfoTable>{!d.history.length&&<p>No points recorded for this year.</p>}</SectionCard>
  </>}
  <ResourceState loading={invoices.loading} error={invoices.error} onRetry={invoices.reload}/>
  <SavedInvoiceDetails invoice={invoices.data?.find(i=>i.invoice_id===selected)??null} onClose={()=>setSelected(null)}/>
 </div>;
}
