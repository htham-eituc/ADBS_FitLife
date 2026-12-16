import { InfoCell, InfoTable } from "@/components/shared/MemberPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardDescription } from "@/components/ui/card";
import { TableRow } from "@/components/ui/table";
import { formatDate } from "@/data/member";
import { clockTime, formatMinutes, gateName, type Checkin } from "@/api/checkins";

// Bảng lượt ra vào; lượt chưa có giờ ra có nút để lễ tân ghi giờ ra.
export default function CheckinTable({
  rows,
  showDate = false,
  onCheckOut,
}: {
  rows: Checkin[];
  showDate?: boolean;
  onCheckOut: (visit: Checkin) => void;
}) {
  return (
    <InfoTable headers={["Lượt", "Hội viên", "Cửa vào", "Giờ vào", "Cửa ra", "Giờ ra", "Thời gian", "Trạng thái", ""]}>
      {rows.map((row) => {
        const inside = row.check_out_time === null;
        return (
          <TableRow key={row.checkin_id}>
            <InfoCell>#{row.checkin_id}</InfoCell>
            <InfoCell>
              {row.full_name}
              <CardDescription>{row.card_code}</CardDescription>
            </InfoCell>
            <InfoCell>{gateName(row.entry_gate_no)}</InfoCell>
            <InfoCell>
              {clockTime(row.check_in_time)}
              {showDate && <CardDescription>{formatDate(row.visit_date)}</CardDescription>}
            </InfoCell>
            <InfoCell>{gateName(row.exit_gate_no)}</InfoCell>
            <InfoCell>{clockTime(row.check_out_time)}</InfoCell>
            <InfoCell>{formatMinutes(row.minutes)}</InfoCell>
            <InfoCell>
              <Badge size="sm" color={inside ? "primary" : "gray"}>{row.status}</Badge>
            </InfoCell>
            <InfoCell>
              {inside && (
                <Button size="sm" variant="outline" onClick={() => onCheckOut(row)}>Ghi giờ ra</Button>
              )}
            </InfoCell>
          </TableRow>
        );
      })}
    </InfoTable>
  );
}
