import {useEffect,useState} from 'react';
import {ptApi} from '@/api/staff-pt';
import {useEmployeeAccounts} from '@/data/employee-accounts';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard,StatCard} from '@/components/shared/StaffPage';
import {TableRow} from '@/components/ui/table';
export default function TrainerReviews(){
 const {active}=useEmployeeAccounts('trainer');
 const id=active?.staff_id??0;
 const [reviews,setReviews]=useState<Awaited<ReturnType<typeof ptApi.reviews>>>([]),[error,setError]=useState('');
 useEffect(()=>{if(id)ptApi.reviews(id).then(setReviews).catch(e=>setError(e.message));},[id]);
 const average=reviews.length?reviews.reduce((n,r)=>n+r.rating,0)/reviews.length:0;
 return <div className="space-y-6"><PageHeading title="Đánh giá HLV" description="Đánh giá từ những buổi PT đã hoàn thành."/><p>Huấn luyện viên: <strong>{active?.full_name??'Chưa chọn nhân viên'}</strong></p>{error&&<p role="alert" className="text-red-600">{error}</p>}
 <StatCard label="Điểm trung bình" value={average.toFixed(1)} hint={`${reviews.length} đánh giá`}/><SectionCard title="Nhận xét"><InfoTable headers={['Ngày','Hội viên','Điểm','Nhận xét']}>{reviews.map(r=><TableRow key={r.appointment_id}><InfoCell>{new Date(r.reviewed_at).toLocaleDateString('vi-VN')}</InfoCell><InfoCell>{r.member_name}</InfoCell><InfoCell>{r.rating}/5</InfoCell><InfoCell>{r.comment??'—'}</InfoCell></TableRow>)}</InfoTable></SectionCard></div>;
}
