import {useEffect,useState} from 'react';
import InvoiceTable from '@/components/shared/invoice-table';
import InvoiceDetails from '@/components/shared/InvoiceDetails';
import {invoices,visits,type Invoice} from '@/data/member';
import {useActiveMember} from '@/data/member-characters';
import {ptApi,type Appointment} from '@/api/staff-pt';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {TableRow} from '@/components/ui/table';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import SketchDialog from '@/components/shared/SketchDialog';
export default function History(){
 const active=useActiveMember(),memberId=active?Number(active.id.replace(/\D/g,'')):0;
 const [rows,setRows]=useState<Appointment[]>([]),[selected,setSelected]=useState<Appointment|null>(null),[invoice,setInvoice]=useState<Invoice|null>(null),[rating,setRating]=useState(5),[comment,setComment]=useState(''),[error,setError]=useState('');
 const load=()=>{if(memberId)ptApi.appointments({member_id:memberId}).then(setRows).catch(e=>setError(e.message));};
 useEffect(()=>{load();},[memberId]);
 const review=async()=>{if(!selected)return;try{await ptApi.review(selected.appointment_id,{member_id:memberId,rating,comment});setSelected(null);setComment('');await load();}catch(e){setError(e instanceof Error?e.message:'Không gửi được đánh giá.');}};
 const cancel=async(row:Appointment)=>{try{await ptApi.cancel(row.appointment_id);await load();window.dispatchEvent(new Event('fitlife:pt-changed'));}catch(e){setError(e instanceof Error?e.message:'Không hủy được lịch.');}};
 return <div className="space-y-6"><PageHeading title="Lịch sử" description="Giao dịch, lượt ra vào và lịch PT của bạn."/>{error&&<p role="alert" className="text-red-600">{error}</p>}
 <Tabs defaultValue="sessions"><TabsList><TabsTrigger value="sessions">Buổi PT</TabsTrigger><TabsTrigger value="transactions">Giao dịch</TabsTrigger><TabsTrigger value="visits">Ra vào</TabsTrigger></TabsList>
 <TabsContent value="sessions"><Card><InfoTable headers={['Ngày','Giờ','Gói','HLV','Chi nhánh','Trạng thái','']}>{rows.map(r=><TableRow key={r.appointment_id}><InfoCell>{r.appt_date}</InfoCell><InfoCell>{r.start_time}</InfoCell><InfoCell>{r.plan_name}</InfoCell><InfoCell>{r.trainer_name}</InfoCell><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.status}</InfoCell><InfoCell>{r.status==='Đã đặt'?<Button size="sm" variant="outline" onClick={()=>cancel(r)}>Hủy</Button>:r.status==='Đã hoàn thành'&&!r.rating?<Button size="sm" onClick={()=>setSelected(r)}>Đánh giá</Button>:r.rating?`${r.rating}/5`:null}</InfoCell></TableRow>)}</InfoTable></Card></TabsContent>
 <TabsContent value="transactions"><InvoiceTable title="Lịch sử giao dịch" data={invoices.filter(i=>i.status==='Đã thanh toán')} onView={setInvoice}/></TabsContent>
 <TabsContent value="visits"><Card><InfoTable headers={['Ngày','Chi nhánh','Giờ vào','Giờ ra']}>{visits.map(v=><TableRow key={v.date}><InfoCell>{v.date}</InfoCell><InfoCell>{v.branch}</InfoCell><InfoCell>{v.start}</InfoCell><InfoCell>{v.end}</InfoCell></TableRow>)}</InfoTable></Card></TabsContent></Tabs>
 <InvoiceDetails selected={invoice} onClose={()=>setInvoice(null)}/><SketchDialog open={!!selected} onOpenChange={open=>{if(!open)setSelected(null);}} title="Đánh giá HLV" actionLabel="Gửi đánh giá" onAction={review}><label>Điểm<select className="block w-full rounded border p-2" value={rating} onChange={e=>setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} sao</option>)}</select></label><label>Nhận xét<textarea className="block w-full rounded border p-2" maxLength={2000} value={comment} onChange={e=>setComment(e.target.value)}/></label></SketchDialog></div>;
}
