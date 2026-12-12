import { useState } from 'react';
import { useResource } from '@/hooks/use-resource';
import { useActiveBranch, selectBranch } from '@/data/active-branch';
import type { Options } from '@/api/catalog';
import type { FinanceReport } from '@/api/reports';
import { PageHeading, InfoTable, InfoCell } from './MemberPage';
import { ResourceState } from './CatalogForm';
import { SectionCard, StatCard } from './StaffPage';
import RevenueChart from './RevenueChart';
import { money } from '@/data/member';
export default function FinancialReports({ system=false }: {system?:boolean}) {
 const activeBranch=useActiveBranch();
 const [branch,setBranch]=useState('');
 const [paymentResult,setPaymentResult]=useState('');
 const [grain,setGrain]=useState('day');
 const [from,setFrom]=useState(''); const [to,setTo]=useState('');
 const [year,setYear]=useState(String(new Date().getFullYear()));
 const options=useResource<Options>('/catalog/options');
 const query=new URLSearchParams({year,grain});
 if (!system) query.set('branch_id',String(activeBranch)); else if(branch) query.set('branch_id',branch);
 if(from)query.set('from',from); if(to)query.set('to',to);
 const report=useResource<FinanceReport>('/reports/finance?'+query);
 const d=report.data;
 return <div className="space-y-6">
  <PageHeading title={system?'System financial reports':'Branch financial reports'} description="Revenue uses payment date and paid invoices only. Date boundaries are inclusive. Tier distribution covers all members in the selected year."/>
  <div className="flex flex-wrap gap-4">
   <label>Branch<select className="block rounded border p-2" value={system?branch:String(activeBranch)} onChange={e=>system?setBranch(e.target.value):selectBranch(Number(e.target.value))}>
    {system&&<option value="">All branches</option>}{options.data?.branches.map(b=><option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}
   </select></label>
   <label>Interval<select className="block rounded border p-2" value={grain} onChange={e=>setGrain(e.target.value)}><option value="day">Daily</option><option value="month">Monthly</option><option value="year">Yearly</option></select></label>
   <label>From<input className="block rounded border p-2" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
   <label>Through<input className="block rounded border p-2" type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
   <label>Tier year<input className="block rounded border p-2" type="number" min="1" max="9998" value={year} onChange={e=>setYear(e.target.value)}/></label>
  </div>
  <ResourceState loading={report.loading} error={report.error} onRetry={report.reload}/>
  <ResourceState loading={options.loading} error={options.error} onRetry={options.reload}/>
  {d&&<>
   <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Paid revenue" value={money(d.summary.revenue)}/><StatCard label="Paid invoices" value={d.summary.invoices}/><StatCard label="Discounts" value={money(d.summary.discount)}/></div>
   {!d.summary.invoices&&<p>No paid invoices match these filters.</p>}
   <RevenueChart title="Revenue over time" description="Net of invoice discounts" categories={d.daily.map(r=>r.day)} series={[{name:'Revenue',data:d.daily.map(r=>r.revenue)}]}/>
   <SectionCard title="Revenue by branch"><InfoTable headers={['Branch','Invoices','Net revenue']}>{d.branches.map(r=><tr key={r.branch_id}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.invoices}</InfoCell><InfoCell>{money(r.revenue)}</InfoCell></tr>)}</InfoTable></SectionCard>
   {['product','plan'].map(kind=><SectionCard key={kind} title={kind==='product'?'Popular products':'Popular plans'} description="Ranked by units sold. Gross line revenue is before invoice discounts."><InfoTable headers={['Item','Units','Gross revenue']}>{d.popular.filter(r=>r.kind===kind).map(r=><tr key={r.item_id}><InfoCell>{r.name}</InfoCell><InfoCell>{r.quantity}</InfoCell><InfoCell>{money(r.gross_revenue)}</InfoCell></tr>)}</InfoTable></SectionCard>)}
   <SectionCard title="Payment transaction history" description="Uses transaction date; includes all payment results, independently of invoice status.">
    <label>Result<select value={paymentResult} onChange={e=>setPaymentResult(e.target.value)}><option value="">All results</option>{[...new Set(d.payments.map(p=>p.result))].map(r=><option key={r}>{r}</option>)}</select></label>
    <InfoTable headers={['Transaction','Invoice','Member','Branch','Time','Amount','Result','Method']}>{d.payments.filter(p=>!paymentResult||p.result===paymentResult).map(p=><tr key={p.txn_id}><InfoCell>{p.txn_id}</InfoCell><InfoCell>#{p.invoice_id}</InfoCell><InfoCell>{p.member_name}</InfoCell><InfoCell>{p.branch_name}</InfoCell><InfoCell>{p.txn_time.replace('T',' ')}</InfoCell><InfoCell>{money(p.amount)}</InfoCell><InfoCell>{p.result}</InfoCell><InfoCell>{p.payment_method??'-'}</InfoCell></tr>)}</InfoTable>
    {!d.payments.length&&<p>No payment transactions match these filters.</p>}
   </SectionCard>
   <SectionCard title={'System tier distribution - '+year}><InfoTable headers={['Tier','Annual spending threshold','Discount','Members']}>{d.tiers.map(t=><tr key={t.tier_id}><InfoCell>{t.tier_name}</InfoCell><InfoCell>{money(t.min_annual_spend)}</InfoCell><InfoCell>{t.discount_pct}%</InfoCell><InfoCell>{t.members}</InfoCell></tr>)}</InfoTable></SectionCard>
  </>}
 </div>;
}
