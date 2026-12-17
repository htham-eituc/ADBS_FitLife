import { useEffect } from "react";
import { InfoCell, InfoTable } from "@/components/shared/MemberPage";
import { ResourceState } from "@/components/shared/CatalogForm";
import { Card, CardDescription } from "@/components/ui/card";
import { TableRow } from "@/components/ui/table";
import { CHECKINS_CHANGED, clockTime, formatMinutes, gateName, type Checkin } from "@/api/checkins";
import { formatDate } from "@/data/member";
import { useResource } from "@/hooks/use-resource";

// Lịch sử ra vào của hội viên đang chọn, mới nhất trước.
export default function MemberVisits({ memberId }: { memberId: number }) {
  const visits = useResource<Checkin[]>(`/checkins?member_id=${memberId}`);
  const { reload } = visits;

  useEffect(() => {
    window.addEventListener(CHECKINS_CHANGED, reload);
    return () => window.removeEventListener(CHECKINS_CHANGED, reload);
  }, [reload]);

  return (
    <Card>
      <ResourceState loading={visits.loading} error={visits.error} onRetry={reload} />
      {visits.data && (visits.data.length ? (
        <InfoTable headers={["Ngày", "Chi nhánh", "Cửa vào", "Giờ vào", "Giờ ra", "Thời gian"]}>
          {visits.data.map((visit) => (
            <TableRow key={visit.checkin_id}>
              <InfoCell>{formatDate(visit.visit_date)}</InfoCell>
              <InfoCell>{visit.branch_name}</InfoCell>
              <InfoCell>{gateName(visit.entry_gate_no)}</InfoCell>
              <InfoCell>{clockTime(visit.check_in_time)}</InfoCell>
              <InfoCell>{clockTime(visit.check_out_time)}</InfoCell>
              <InfoCell>{visit.check_out_time ? formatMinutes(visit.minutes) : "Đang trong chi nhánh"}</InfoCell>
            </TableRow>
          ))}
        </InfoTable>
      ) : <CardDescription>Chưa có lượt ra vào nào.</CardDescription>)}
    </Card>
  );
}
