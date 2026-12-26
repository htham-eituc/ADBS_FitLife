import { useState } from "react";
import {
  InfoCell,
  InfoTable,
  PageHeading,
} from "@/components/shared/MemberPage";
import {
  FormInput,
  SectionCard,
  StatusBadge,
} from "@/components/shared/StaffPage";
import { TableRow } from "@/components/ui/table";
import { useResource } from "@/hooks/use-resource";
import { ResourceState } from "@/components/shared/CatalogForm";
import { formatDate, isoDate } from "@/data/member";

const daysFromToday = (value: string) =>
  Math.round(
    (new Date(value + "T12:00:00").getTime() -
      new Date(isoDate(0) + "T12:00:00").getTime()) /
      86400000,
  );

export default function MemberCare() {
  const [expiryDays, setExpiryDays] = useState(7);
  const [absentDays, setAbsentDays] = useState(30);
  const members = useResource<{member_id:number;full_name:string;phone:string;next_end_date:string|null}[]>('/members');
  const inactive = useResource<{member_id:number;full_name:string;phone:string;last_check_in:string|null;reg_date:string}[]>(`/members/inactive?days=${Math.max(1, Math.floor(absentDays) || 1)}`);
  const rows = [
    ...(members.data??[])
      .filter((row) => row.next_end_date && daysFromToday(row.next_end_date) >= 0 && daysFromToday(row.next_end_date) <= expiryDays)
      .map((row) => ({
        id: row.member_id,
        member: row.full_name,
        phone: row.phone,
        reason: "Sắp hết hạn",
        detail: `Gói gần nhất hết hạn ${formatDate(row.next_end_date!)}`,
      })),
    ...(inactive.data??[])
      .map((row) => ({
        id: row.member_id,
        member: row.full_name,
        phone: row.phone,
        reason: "Lâu chưa quay lại",
        detail: row.last_check_in ? `Check-in gần nhất ${formatDate(row.last_check_in)}` : `Chưa check-in; đăng ký ${formatDate(row.reg_date)}`,
      })),
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Chăm sóc hội viên"
        description="Hội viên có gói sắp hết hạn hoặc lâu chưa quay lại."
      />
      <ResourceState loading={members.loading || inactive.loading} error={members.error || inactive.error} onRetry={() => { members.reload(); inactive.reload(); }}/>
      <SectionCard
        title="Danh sách cần liên hệ"
        description="Danh sách toàn hệ thống; chọn ngưỡng trước khi xem."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:w-2/3">
          <FormInput
            id="care-expiry"
            label="Gói hết hạn trong vòng (ngày)"
            type="number"
            min={1}
            value={expiryDays}
            onChange={(event) => setExpiryDays(Number(event.target.value))}
          />
          <FormInput
            id="care-absent"
            label="Không check-in từ (ngày)"
            type="number"
            min={1}
            value={absentDays}
            onChange={(event) => setAbsentDays(Number(event.target.value))}
          />
        </div>
        <InfoTable
          headers={["Mã", "Hội viên", "Số điện thoại", "Lý do", "Chi tiết"]}
        >
          {rows.map((row) => (
            <TableRow key={row.id + row.reason}>
              <InfoCell>{row.id}</InfoCell>
              <InfoCell>{row.member}</InfoCell>
              <InfoCell>{row.phone}</InfoCell>
              <InfoCell>
                <StatusBadge status={row.reason} />
              </InfoCell>
              <InfoCell>{row.detail}</InfoCell>
            </TableRow>
          ))}
        </InfoTable>
      </SectionCard>
    </div>
  );
}
