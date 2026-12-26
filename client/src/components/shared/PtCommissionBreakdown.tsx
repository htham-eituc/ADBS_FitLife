import type { Commission } from '@/api/staff-pt';
import { InfoTable, InfoCell } from './MemberPage';
import { SectionCard, StatCard } from './StaffPage';
import { TableRow } from '@/components/ui/table';

export default function PtCommissionBreakdown({rows, trainerId, loading=false, error=''}:{
  rows:Commission[]; trainerId:number; loading?:boolean; error?:string;
}) {
  const mine=rows.filter(row=>row.trainer_id===trainerId);
  const unavailable=loading||Boolean(error)||!trainerId;
  const sessions=mine.reduce((sum,row)=>sum+row.completed_sessions,0);
  const total=mine.reduce((sum,row)=>sum+(row.commission??0),0);
  return <div className="space-y-6" aria-busy={loading}>
    {error&&<p role="alert" className="text-red-600">{error}</p>}
    <div className="grid gap-4 sm:grid-cols-2">
      <StatCard label="Buổi PT hoàn thành trong kỳ" value={unavailable?'—':sessions}/>
      <StatCard label="Tổng hoa hồng các chi nhánh phải trả" value={unavailable?'—':total.toLocaleString('vi-VN')+' ₫'}/>
    </div>
    <SectionCard title="Các chi nhánh phải trả hoa hồng">
      {loading?<p role="status">Đang tải hoa hồng…</p>:error?<p>Chưa thể tính hoa hồng cho kỳ này.</p>:!trainerId?<p>Chọn HLV để xem các chi nhánh phải trả.</p>:mine.length===0?<p>HLV không có buổi PT hoàn thành trong kỳ đã chọn.</p>:
        <InfoTable headers={['Chi nhánh phải trả','Số buổi','Mức mỗi buổi','Hoa hồng phải trả']}>
          {mine.map(row=><TableRow key={row.branch_id}>
            <InfoCell>{row.branch_name}</InfoCell><InfoCell>{row.completed_sessions}</InfoCell>
            <InfoCell>{row.rate?.toLocaleString('vi-VN')??'Chưa đặt mức'}</InfoCell>
            <InfoCell>{row.commission?.toLocaleString('vi-VN')??'—'}</InfoCell>
          </TableRow>)}
        </InfoTable>}
    </SectionCard>
  </div>;
}
