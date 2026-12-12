import {useEffect,useState} from 'react';
import {ptApi,staffApi,type Staff} from '@/api/staff-pt';
import {useActiveBranch} from '@/data/active-branch';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard,StatCard} from '@/components/shared/StaffPage';
import {TableRow} from '@/components/ui/table';
export default function TrainerReviews(){
 const branch=useActiveBranch(),[trainers,setTrainers]=useState<Staff[]>([]),[id,setId]=useState(0),[reviews,setReviews]=useState<Awaited<ReturnType<typeof ptApi.reviews>>>([]),[error,setError]=useState('');
 useEffect(()=>{staffApi.list(branch).then(rows=>{const t=rows.filter(r=>r.position==='HLV');setTrainers(t);setId(t[0]?.staff_id??0);}).catch(e=>setError(e.message));},[branch]);
 useEffect(()=>{if(id)ptApi.reviews(id).then(setReviews).catch(e=>setError(e.message));},[id]);
 const average=reviews.length?reviews.reduce((n,r)=>n+r.rating,0)/reviews.length:0;
 return <div className="space-y-6"><PageHeading title="Đánh giá HLV" description="Đánh giá từ những buổi PT đã hoàn thành."/><label>Huấn luyện viên<select className="ml-2 rounded border p-2" value={id} onChange={e=>setId(Number(e.target.value))}>{trainers.map(t=><option value={t.staff_id} key={t.staff_id}>{t.full_name}</option>)}</select></label>{error&&<p role="alert" className="text-red-600">{error}</p>}
 <StatCard label="Điểm trung bình" value={average.toFixed(1)} hint={`${reviews.length} đánh giá`}/><SectionCard title="Nhận xét"><InfoTable headers={['Ngày','Hội viên','Điểm','Nhận xét']}>{reviews.map(r=><TableRow key={r.appointment_id}><InfoCell>{new Date(r.reviewed_at).toLocaleDateString('vi-VN')}</InfoCell><InfoCell>{r.member_name}</InfoCell><InfoCell>{r.rating}/5</InfoCell><InfoCell>{r.comment??'—'}</InfoCell></TableRow>)}</InfoTable></SectionCard></div>;
}
