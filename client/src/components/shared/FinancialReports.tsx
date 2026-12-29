import { useMemo, useState } from 'react';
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
import { FlowbiteInput, FlowbiteSelect } from './FlowbiteForm';
import { inputControlClass } from '@/components/ui/form-styles';
type Operations = {
 occupancy:{branch_id:number;branch_name:string;capacity:number;hour:number;entries:number;inside_at_start:number}[];
 inventory:{branch_id:number;branch_name:string;product_id:number;name:string;status:string;quantity:number}[];
 trainers:{branch_id:number;branch_name:string;trainer_id:number;trainer_name:string;completed_sessions:number;average_rating:number|null}[];
};
const reportLabels:Record<string,string>={all:'Tất cả báo cáo',revenue:'Doanh thu',product:'Sản phẩm bán chạy',plan:'Gói dịch vụ bán chạy',topPlans:'Gói có doanh thu cao (6 tháng)',occupancy:'Lượt vào và sức chứa',inventory:'Tồn kho',trainers:'Hiệu suất huấn luyện viên',payments:'Lịch sử thanh toán',tiers:'Phân bố hạng'};
const columnLabels:Record<string,string>={report:'Báo cáo',invoices:'Số hóa đơn',revenue:'Doanh thu',discount:'Giảm giá',branch_id:'Mã chi nhánh',branch_name:'Chi nhánh',day:'Ngày',kind:'Loại',item_id:'Mã mặt hàng',name:'Tên',quantity:'Số lượng',gross_revenue:'Doanh thu trước giảm giá',plan_code:'Mã gói',txn_id:'Mã giao dịch',invoice_id:'Mã hóa đơn',member_id:'Mã hội viên',member_name:'Hội viên',amount:'Số tiền',result:'Kết quả',txn_time:'Thời gian giao dịch',payment_method:'Phương thức thanh toán',tier_id:'Mã hạng',tier_name:'Hạng hội viên',min_annual_spend:'Ngưỡng chi tiêu năm',discount_pct:'Ưu đãi (%)',members:'Số hội viên',capacity:'Sức chứa',hour:'Giờ',entries:'Lượt vào',inside_at_start:'Người có mặt đầu giờ',status:'Trạng thái',product_id:'Mã sản phẩm',trainer_id:'Mã huấn luyện viên',trainer_name:'Huấn luyện viên',completed_sessions:'Buổi hoàn thành',average_rating:'Điểm đánh giá trung bình'};
const paymentResultLabel=(value:string)=>({success:'Thành công',succeeded:'Thành công',paid:'Đã thanh toán',failed:'Thất bại',failure:'Thất bại',pending:'Đang xử lý',refunded:'Đã hoàn tiền',cancelled:'Đã hủy',canceled:'Đã hủy'} as Record<string,string>)[value.trim().toLocaleLowerCase('en')]??value;
const paymentMethodLabel=(value:string|null)=>value?(({cash:'Tiền mặt',card:'Thẻ',banktransfer:'Chuyển khoản',bank_transfer:'Chuyển khoản','bank transfer':'Chuyển khoản'} as Record<string,string>)[value.trim().toLocaleLowerCase('en')]??value):'—';
function PaymentTable({ payments }: { payments: FinanceReport['payments'] }) {
 const pageSize = 50;
 const [page, setPage] = useState(1);
 const pages = Math.ceil(payments.length / pageSize);
 const current = Math.min(page, pages);
 const start = (current - 1) * pageSize;
 if (!payments.length) return <p>Không có giao dịch thanh toán phù hợp với bộ lọc.</p>;
 return <>
    <InfoTable headers={['Mã giao dịch','Mã hóa đơn','Hội viên','Chi nhánh','Thời gian','Số tiền','Kết quả','Phương thức']}>{payments.slice(start, start + pageSize).map(p=><tr key={p.txn_id}><InfoCell>{p.txn_id}</InfoCell><InfoCell>#{p.invoice_id}</InfoCell><InfoCell>{p.member_name}</InfoCell><InfoCell>{p.branch_name}</InfoCell><InfoCell>{p.txn_time.replace('T',' ')}</InfoCell><InfoCell>{money(p.amount)}</InfoCell><InfoCell>{paymentResultLabel(p.result)}</InfoCell><InfoCell>{paymentMethodLabel(p.payment_method)}</InfoCell></tr>)}</InfoTable>
    {pages > 1 && <nav aria-label="Phân trang giao dịch" className="mt-3 flex flex-wrap items-center justify-end gap-3 text-sm">
     <span aria-live="polite">Trang {current} / {pages} · {payments.length.toLocaleString('vi-VN')} giao dịch</span>
     <Button type="button" variant="outline" disabled={current === 1} onClick={() => setPage(1)}>Trang đầu</Button>
     <Button type="button" variant="outline" disabled={current === 1} onClick={() => setPage(current - 1)}>Trang trước</Button>
     <Button type="button" variant="outline" disabled={current === pages} onClick={() => setPage(current + 1)}>Trang sau</Button>
     <Button type="button" variant="outline" disabled={current === pages} onClick={() => setPage(pages)}>Trang cuối</Button>
    </nav>}
 </>;
}

export default function FinancialReports({ system=false }: {system?:boolean}) {
 const activeBranch=useActiveBranch();
 const [branch,setBranch]=useState('');
 const [section,setSection]=useState(system ? 'revenue' : 'all');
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
 const showOperations = ['occupancy','inventory','trainers'].some(show);
 const showFinance = section === 'all' || !showOperations;
 const d=report.data;
 const payments = useMemo(() => {
  const rows = d?.payments ?? [];
  return paymentResult ? rows.filter(p => p.result === paymentResult) : rows;
 }, [d?.payments, paymentResult]);
 const displayedPlans=d?.topPlansSixMonths??[];
 const displayedOccupancy=operations.data?.occupancy??[];
 const exportCsv=()=>{
  const records: {report:string; data:Record<string,unknown>}[]=[];
  const add=(name:string, data:object[])=>{ if(show(name)) for(const item of data) records.push({report:name,data:item as Record<string,unknown>}); };
  if(d){ add('revenue',[d.summary,...d.branches,...d.daily]); add('product',d.popular.filter(x=>x.kind==='product')); add('plan',d.popular.filter(x=>x.kind==='plan')); add('topPlans',displayedPlans); add('payments',payments); add('tiers',d.tiers); }
  if(operations.data){add('occupancy',displayedOccupancy); add('inventory',operations.data.inventory); add('trainers',operations.data.trainers);}
  const columns=[...new Set(records.flatMap(record=>Object.keys(record.data)))];
  const rows: unknown[][]=[['Báo cáo',...columns.map(column=>columnLabels[column]??column)],...records.map(record=>[reportLabels[record.report]??record.report,...columns.map(column=>column==='kind'?(record.data[column]==='product'?'Sản phẩm':record.data[column]==='plan'?'Gói dịch vụ':record.data[column]??''):(record.data[column]??''))])];
  const csv=rows.map(row=>row.map(value=>{ const raw=String(value??''); const safe=typeof value==='string'&&/^[\s]*[=+@-]/.test(raw) ? "'"+raw : raw; return `"${safe.replace(/"/g,'""')}"`; }).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a'); link.href=url; link.download=`bao-cao-${section}.csv`; link.click(); URL.revokeObjectURL(url);
 };
 return <div className="space-y-6">
  <PageHeading title={system?'Báo cáo tài chính hệ thống':'Báo cáo tài chính chi nhánh'} description="Doanh thu tính theo ngày thanh toán của hóa đơn đã thanh toán. Ngày bắt đầu và kết thúc đều được tính. Phân bố hạng dựa trên toàn bộ hội viên trong năm được chọn."/>
  <div className="flex flex-wrap items-end gap-4">
   <label className="flex w-64 flex-col gap-2 text-sm font-medium text-gray-900">Báo cáo<FlowbiteSelect value={section} onChange={e=>setSection(e.target.value)}>{Object.entries(reportLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</FlowbiteSelect></label>
   <Button type="button" variant="outline" onClick={exportCsv} disabled={(showFinance && !d) || (showOperations && !operations.data)}>Xuất CSV</Button>
   <label className="flex w-60 flex-col gap-2 text-sm font-medium text-gray-900">Chi nhánh<FlowbiteSelect value={system?branch:String(activeBranch)} onChange={e=>system?setBranch(e.target.value):selectBranch(Number(e.target.value))}>
    {system&&<option value="">Tất cả chi nhánh</option>}{options.data?.branches.map(b=><option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}
   </FlowbiteSelect></label>
   <label className="flex w-44 flex-col gap-2 text-sm font-medium text-gray-900">Khoảng thời gian<FlowbiteSelect value={grain} onChange={e=>setGrain(e.target.value)}><option value="day">Theo ngày</option><option value="month">Theo tháng</option><option value="quarter">Theo quý</option><option value="year">Theo năm</option></FlowbiteSelect></label>
   <label className="flex w-44 flex-col gap-2 text-sm font-medium text-gray-900">Từ ngày<FlowbiteInput className={inputControlClass} type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
   <label className="flex w-44 flex-col gap-2 text-sm font-medium text-gray-900">Đến ngày<FlowbiteInput className={inputControlClass} type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
   <label className="flex w-36 flex-col gap-2 text-sm font-medium text-gray-900">Năm xét hạng<FlowbiteInput className={inputControlClass} type="number" min="1" max="9998" value={year} onChange={e=>setYear(e.target.value)}/></label>
  </div>
  {showFinance && <ResourceState loading={report.loading} error={report.error} onRetry={report.reload}/>}
  <ResourceState loading={!system && options.loading} error={options.error} onRetry={options.reload}/>
  {showOperations && <ResourceState loading={operations.loading} error={operations.error} onRetry={operations.reload}/>}
  {operations.data&&<>
   {show('occupancy')&&<SectionCard title="Lượt vào theo giờ và sức chứa" description="Dùng ngày bắt đầu đã chọn; nếu chưa chọn, báo cáo lấy ngày hôm nay. Sức chứa theo thông tin hiện tại của chi nhánh."><InfoTable headers={['Chi nhánh','Giờ','Lượt vào','Người có mặt đầu giờ','Tỷ lệ sức chứa']}>
    {displayedOccupancy.map(r=><tr key={`${r.branch_id}-${r.hour}`}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{String(r.hour).padStart(2,'0')}:00</InfoCell><InfoCell>{r.entries}</InfoCell><InfoCell>{r.inside_at_start}</InfoCell><InfoCell>{(100*r.inside_at_start/r.capacity).toFixed(1)}%</InfoCell></tr>)}
   </InfoTable></SectionCard>}
   {show('inventory')&&<SectionCard title="Tồn kho hiện tại theo chi nhánh"><InfoTable headers={['Chi nhánh','Sản phẩm','Trạng thái','Số lượng']}>{operations.data.inventory.map(r=><tr key={`${r.branch_id}-${r.product_id}`}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.name}</InfoCell><InfoCell>{r.status}</InfoCell><InfoCell>{r.quantity}</InfoCell></tr>)}</InfoTable></SectionCard>}
   {show('trainers')&&<SectionCard title="Hiệu suất huấn luyện viên" description="Số buổi hoàn thành theo chi nhánh và ngày hẹn."><InfoTable headers={['Chi nhánh','Huấn luyện viên','Buổi hoàn thành','Điểm đánh giá trung bình']}>{operations.data.trainers.map(r=><tr key={`${r.branch_id}-${r.trainer_id}`}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.trainer_name}</InfoCell><InfoCell>{r.completed_sessions}</InfoCell><InfoCell>{r.average_rating??'—'}</InfoCell></tr>)}</InfoTable></SectionCard>}
  </>}
  {d&&<>
   {show('revenue')&&<>
   <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Doanh thu đã thanh toán" value={money(d.summary.revenue)}/><StatCard label="Hóa đơn đã thanh toán" value={d.summary.invoices}/><StatCard label="Giảm giá" value={money(d.summary.discount)}/></div>
   {!d.summary.invoices&&<p>Không có hóa đơn đã thanh toán phù hợp với bộ lọc.</p>}
   <RevenueChart title="Doanh thu theo thời gian" description="Doanh thu sau khi trừ giảm giá hóa đơn" categories={d.daily.map(r=>r.day)} series={[{name:'Doanh thu',data:d.daily.map(r=>r.revenue)}]}/>
   <SectionCard title="Doanh thu theo chi nhánh"><InfoTable headers={['Chi nhánh','Số hóa đơn','Doanh thu sau giảm giá']}>{d.branches.map(r=><tr key={r.branch_id}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.invoices}</InfoCell><InfoCell>{money(r.revenue)}</InfoCell></tr>)}</InfoTable></SectionCard></>}
   {['product','plan'].filter(show).map(kind=><SectionCard key={kind} title={kind==='product'?'Sản phẩm bán chạy':'Gói dịch vụ bán chạy'} description="Xếp hạng theo số lượng đã bán. Doanh thu dòng hàng chưa trừ giảm giá hóa đơn."><InfoTable headers={['Mặt hàng','Số lượng','Doanh thu trước giảm giá']}>{d.popular.filter(r=>r.kind===kind).map(r=><tr key={r.item_id}><InfoCell>{r.name}</InfoCell><InfoCell>{r.quantity}</InfoCell><InfoCell>{money(r.gross_revenue)}</InfoCell></tr>)}</InfoTable></SectionCard>)}
   {show('topPlans')&&<SectionCard title="Gói dịch vụ có doanh thu cao trong 6 tháng qua" description="Doanh thu gói chưa trừ giảm giá hóa đơn."><InfoTable headers={['Gói dịch vụ','Số lượng','Doanh thu trước giảm giá']}>{displayedPlans.map(r=><tr key={r.plan_code}><InfoCell>{r.name}</InfoCell><InfoCell>{r.quantity}</InfoCell><InfoCell>{money(r.gross_revenue)}</InfoCell></tr>)}</InfoTable>{!displayedPlans.length&&<p>Không có gói dịch vụ nào được thanh toán trong 6 tháng qua tại chi nhánh này.</p>}</SectionCard>}
   {show('payments')&&<SectionCard title="Lịch sử giao dịch thanh toán" description="Tính theo ngày giao dịch; bao gồm mọi kết quả thanh toán, không phụ thuộc trạng thái hóa đơn.">
    <label className="mb-3 flex max-w-sm flex-col gap-2 text-sm font-medium text-gray-900">Kết quả<FlowbiteSelect value={paymentResult} onChange={e=>setPaymentResult(e.target.value)}><option value="">Tất cả kết quả</option>{[...new Set(d.payments.map(p=>p.result))].map(r=><option key={r} value={r}>{paymentResultLabel(r)}</option>)}</FlowbiteSelect></label>
    <PaymentTable key={JSON.stringify([query.toString(), paymentResult])} payments={payments}/>
   </SectionCard>}
   {show('tiers')&&<SectionCard title={'Phân bố hạng hội viên - năm '+year}><InfoTable headers={['Hạng hội viên','Ngưỡng chi tiêu năm','Ưu đãi','Số hội viên']}>{d.tiers.map(t=><tr key={t.tier_id}><InfoCell>{t.tier_name}</InfoCell><InfoCell>{money(t.min_annual_spend)}</InfoCell><InfoCell>{t.discount_pct}%</InfoCell><InfoCell>{t.members}</InfoCell></tr>)}</InfoTable></SectionCard>}
  </>}
 </div>;
}
