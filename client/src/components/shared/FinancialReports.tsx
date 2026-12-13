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
import { Button } from '@/components/ui/button';
import { FlowbiteSelect } from './FlowbiteForm';
type Operations = {
 occupancy:{branch_id:number;branch_name:string;capacity:number;hour:number;entries:number;inside_at_start:number}[];
 inventory:{branch_id:number;branch_name:string;product_id:number;name:string;status:string;quantity:number}[];
 trainers:{branch_id:number;branch_name:string;trainer_id:number;trainer_name:string;completed_sessions:number;average_rating:number|null}[];
};
export default function FinancialReports({ system=false }: {system?:boolean}) {
 const activeBranch=useActiveBranch();
 const [branch,setBranch]=useState('');
 const [section,setSection]=useState('all');
 const show=(name:string)=>section==='all'||section===name;
 const [paymentResult,setPaymentResult]=useState('');
 const [grain,setGrain]=useState('day');
 const [from,setFrom]=useState(''); const [to,setTo]=useState('');
 const [year,setYear]=useState(String(new Date().getFullYear()));
 const options=useResource<Options>('/catalog/options');
 const query=new URLSearchParams({year,grain});
 if (!system) query.set('branch_id',String(activeBranch)); else if(branch) query.set('branch_id',branch);
 if(from)query.set('from',from); if(to)query.set('to',to);
 const report=useResource<FinanceReport>('/reports/finance?'+query);
 const operations=useResource<Operations>('/reports/operations?'+query);
 const d=report.data;
 const displayedPlans=d?.topPlansSixMonths??[];
 const displayedOccupancy=operations.data?.occupancy??[];
 const exportCsv=()=>{
  const records: {report:string; data:Record<string,unknown>}[]=[];
  const add=(name:string, data:object[])=>{ if(show(name)) for(const item of data) records.push({report:name,data:item as Record<string,unknown>}); };
  if(d){ add('revenue',[d.summary,...d.branches,...d.daily]); add('product',d.popular.filter(x=>x.kind==='product')); add('plan',d.popular.filter(x=>x.kind==='plan')); add('topPlans',displayedPlans); add('payments',d.payments.filter(p=>!paymentResult||p.result===paymentResult)); add('tiers',d.tiers); }
  if(operations.data){add('occupancy',displayedOccupancy); add('inventory',operations.data.inventory); add('trainers',operations.data.trainers);}
  const columns=[...new Set(records.flatMap(record=>Object.keys(record.data)))];
  const rows: unknown[][]=[['Report',...columns],...records.map(record=>[record.report,...columns.map(column=>record.data[column]??'')])];
  const csv=rows.map(row=>row.map(value=>{ const raw=String(value??''); const safe=typeof value==='string'&&/^[\s]*[=+@-]/.test(raw) ? "'"+raw : raw; return `"${safe.replace(/"/g,'""')}"`; }).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a'); link.href=url; link.download=`report-${section}.csv`; link.click(); URL.revokeObjectURL(url);
 };
 return <div className="space-y-6">
  <PageHeading title={system?'System financial reports':'Branch financial reports'} description="Revenue uses payment date and paid invoices only. Date boundaries are inclusive. Tier distribution covers all members in the selected year."/>
  <div className="flex flex-wrap items-end gap-4">
   <label>Report<FlowbiteSelect value={section} onChange={e=>setSection(e.target.value)}><option value="all">All reports</option><option value="revenue">Revenue</option><option value="product">Popular products</option><option value="plan">Popular plans</option><option value="topPlans">Top plans, last six months</option><option value="occupancy">Occupancy and check-ins</option><option value="inventory">Inventory</option><option value="trainers">Trainer performance</option><option value="payments">Payment history</option><option value="tiers">Tier distribution</option></FlowbiteSelect></label>
   <Button type="button" variant="outline" onClick={exportCsv} disabled={!d||!operations.data}>Export</Button>
   <label>Branch<select className="block rounded border p-2" value={system?branch:String(activeBranch)} onChange={e=>system?setBranch(e.target.value):selectBranch(Number(e.target.value))}>
    {system&&<option value="">All branches</option>}{options.data?.branches.map(b=><option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}
   </select></label>
   <label>Interval<FlowbiteSelect className="min-w-36" value={grain} onChange={e=>setGrain(e.target.value)}><option value="day">Daily</option><option value="month">Monthly</option><option value="quarter">Quarterly</option><option value="year">Yearly</option></FlowbiteSelect></label>
   <label>From<input className="block rounded border p-2" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
   <label>Through<input className="block rounded border p-2" type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
   <label>Tier year<input className="block rounded border p-2" type="number" min="1" max="9998" value={year} onChange={e=>setYear(e.target.value)}/></label>
  </div>
  <ResourceState loading={report.loading} error={report.error} onRetry={report.reload}/>
  <ResourceState loading={options.loading} error={options.error} onRetry={options.reload}/>
  <ResourceState loading={operations.loading} error={operations.error} onRetry={operations.reload}/>
  {operations.data&&<>
   {show('occupancy')&&<SectionCard title="Hourly check-ins and occupancy" description="For the selected From date, or today. Occupancy uses the current recorded branch capacity."><InfoTable headers={['Branch','Hour','Entries','Present at start','Occupancy']}>
    {displayedOccupancy.map(r=><tr key={`${r.branch_id}-${r.hour}`}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{String(r.hour).padStart(2,'0')}:00</InfoCell><InfoCell>{r.entries}</InfoCell><InfoCell>{r.inside_at_start}</InfoCell><InfoCell>{(100*r.inside_at_start/r.capacity).toFixed(1)}%</InfoCell></tr>)}
   </InfoTable></SectionCard>}
   {show('inventory')&&<SectionCard title="Current branch inventory"><InfoTable headers={['Branch','Product','Status','Quantity']}>{operations.data.inventory.map(r=><tr key={`${r.branch_id}-${r.product_id}`}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.name}</InfoCell><InfoCell>{r.status}</InfoCell><InfoCell>{r.quantity}</InfoCell></tr>)}</InfoTable></SectionCard>}
   {show('trainers')&&<SectionCard title="Trainer performance" description="Completed sessions by teaching branch and appointment date."><InfoTable headers={['Branch','Trainer','Completed','Average rating']}>{operations.data.trainers.map(r=><tr key={`${r.branch_id}-${r.trainer_id}`}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.trainer_name}</InfoCell><InfoCell>{r.completed_sessions}</InfoCell><InfoCell>{r.average_rating??'—'}</InfoCell></tr>)}</InfoTable></SectionCard>}
  </>}
  {d&&<>
   {show('revenue')&&<>
   <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Paid revenue" value={money(d.summary.revenue)}/><StatCard label="Paid invoices" value={d.summary.invoices}/><StatCard label="Discounts" value={money(d.summary.discount)}/></div>
   {!d.summary.invoices&&<p>No paid invoices match these filters.</p>}
   <RevenueChart title="Revenue over time" description="Net of invoice discounts" categories={d.daily.map(r=>r.day)} series={[{name:'Revenue',data:d.daily.map(r=>r.revenue)}]}/>
   <SectionCard title="Revenue by branch"><InfoTable headers={['Branch','Invoices','Net revenue']}>{d.branches.map(r=><tr key={r.branch_id}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.invoices}</InfoCell><InfoCell>{money(r.revenue)}</InfoCell></tr>)}</InfoTable></SectionCard></>}
   {['product','plan'].filter(show).map(kind=><SectionCard key={kind} title={kind==='product'?'Popular products':'Popular plans'} description="Ranked by units sold. Gross line revenue is before invoice discounts."><InfoTable headers={['Item','Units','Gross revenue']}>{d.popular.filter(r=>r.kind===kind).map(r=><tr key={r.item_id}><InfoCell>{r.name}</InfoCell><InfoCell>{r.quantity}</InfoCell><InfoCell>{money(r.gross_revenue)}</InfoCell></tr>)}</InfoTable></SectionCard>)}
   {show('topPlans')&&<SectionCard title="Top plan revenue in the last six months" description="Gross line revenue before invoice discounts."><InfoTable headers={['Plan','Units','Gross revenue']}>{displayedPlans.map(r=><tr key={r.plan_code}><InfoCell>{r.name}</InfoCell><InfoCell>{r.quantity}</InfoCell><InfoCell>{money(r.gross_revenue)}</InfoCell></tr>)}</InfoTable>{!displayedPlans.length&&<p>No paid plan sales in the last six months for the selected branch.</p>}</SectionCard>}
   {show('payments')&&<SectionCard title="Payment transaction history" description="Uses transaction date; includes all payment results, independently of invoice status.">
    <label>Result<select value={paymentResult} onChange={e=>setPaymentResult(e.target.value)}><option value="">All results</option>{[...new Set(d.payments.map(p=>p.result))].map(r=><option key={r}>{r}</option>)}</select></label>
    <InfoTable headers={['Transaction','Invoice','Member','Branch','Time','Amount','Result','Method']}>{d.payments.filter(p=>!paymentResult||p.result===paymentResult).map(p=><tr key={p.txn_id}><InfoCell>{p.txn_id}</InfoCell><InfoCell>#{p.invoice_id}</InfoCell><InfoCell>{p.member_name}</InfoCell><InfoCell>{p.branch_name}</InfoCell><InfoCell>{p.txn_time.replace('T',' ')}</InfoCell><InfoCell>{money(p.amount)}</InfoCell><InfoCell>{p.result}</InfoCell><InfoCell>{p.payment_method??'-'}</InfoCell></tr>)}</InfoTable>
    {!d.payments.length&&<p>No payment transactions match these filters.</p>}
   </SectionCard>}
   {show('tiers')&&<SectionCard title={'System tier distribution - '+year}><InfoTable headers={['Tier','Annual spending threshold','Discount','Members']}>{d.tiers.map(t=><tr key={t.tier_id}><InfoCell>{t.tier_name}</InfoCell><InfoCell>{money(t.min_annual_spend)}</InfoCell><InfoCell>{t.discount_pct}%</InfoCell><InfoCell>{t.members}</InfoCell></tr>)}</InfoTable></SectionCard>}
  </>}
 </div>;
}
