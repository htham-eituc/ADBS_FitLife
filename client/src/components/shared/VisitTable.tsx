import type { Visit } from '@/api/gate';
import { visitTime } from '@/api/gate';
import { InfoTable, InfoCell } from './MemberPage';
export default function VisitTable({visits}:{visits:Visit[]}){
 return <><InfoTable headers={['Lượt','Hội viên','Chi nhánh / Cửa','Giờ vào','Giờ ra']}>
  {visits.map(visit=><tr key={visit.checkin_id}><InfoCell>CI{visit.checkin_id}</InfoCell><InfoCell>{visit.full_name}<p className="text-xs text-gray-500">{visit.card_code}</p></InfoCell><InfoCell>{visit.branch_name}<p className="text-xs text-gray-500">Vào {visit.entry_gate_no}{visit.exit_gate_no?' - Ra '+visit.exit_gate_no:''}</p></InfoCell><InfoCell>{visitTime(visit.check_in_time)}</InfoCell><InfoCell>{visitTime(visit.check_out_time)}</InfoCell></tr>)}
 </InfoTable>{!visits.length&&<p className="py-4 text-sm text-gray-500">Chưa có lượt ra vào.</p>}</>;
}
