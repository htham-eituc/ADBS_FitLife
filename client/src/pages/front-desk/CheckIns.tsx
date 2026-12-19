import { useEffect, useState } from "react";
import { PageHeading } from "@/components/shared/MemberPage";
import { SectionCard, StatCard } from "@/components/shared/StaffPage";
import { BranchSelect, CatalogField, ResourceState } from "@/components/shared/CatalogForm";
import { selectControlClass as selectClass } from "@/components/ui/form-styles";
import { Button } from "@/components/ui/button";
import { CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DoorIcon } from "@/icons/door";
import { selectBranch, useActiveBranch } from "@/data/active-branch";
import { formatDate, isoDate } from "@/data/member";
import { useResource } from "@/hooks/use-resource";
import type { Options } from "@/api/catalog";
import { CHECKINS_CHANGED, type BranchOccupancy, type Checkin } from "@/api/checkins";
import CheckinTable from "./checkins/CheckinTable";
import GateSettings from "./checkins/GateSettings";
import ManualCheckinDialog, { type ManualAction } from "./checkins/ManualCheckinDialog";

const VISIT_LIMIT = 500;
const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

export default function CheckIns() {
  const branchId = useActiveBranch();
  const [date, setDate] = useState(isoDate(0));
  const [fromHour, setFromHour] = useState(0);
  const [toHour, setToHour] = useState(24);
  const options = useResource<Options>("/catalog/options");
  const summary = useResource<BranchOccupancy>(`/checkins/summary?branch_id=${branchId}`);
  const visits = useResource<Checkin[]>(
    `/checkins?branch_id=${branchId}&date=${date}&from_hour=${fromHour}&to_hour=${toHour}&limit=${VISIT_LIMIT}`,
  );
  const openVisits = useResource<Checkin[]>(`/checkins?branch_id=${branchId}&open=true&limit=${VISIT_LIMIT}`);
  // Lượt quên check-out từ những ngày trước vẫn tính là đang trong chi nhánh.
  const olderOpen = (openVisits.data ?? []).filter((visit) => visit.visit_date < date);

  const [manual, setManual] = useState<{ memberId: number; action: ManualAction } | null>(null);
  const [notice, setNotice] = useState("");

  const { reload: reloadSummary } = summary;
  const { reload: reloadVisits } = visits;
  const { reload: reloadOpen } = openVisits;
  useEffect(() => {
    const reload = () => {
      reloadSummary();
      reloadVisits();
      reloadOpen();
    };
    window.addEventListener(CHECKINS_CHANGED, reload);
    return () => window.removeEventListener(CHECKINS_CHANGED, reload);
  }, [reloadSummary, reloadVisits, reloadOpen]);

  const branchName = summary.data?.branch_name ?? "chi nhánh";
  const checkOut = (visit: Checkin) => setManual({ memberId: visit.member_id, action: "out" });

  return (
    <div className="space-y-6">
      <PageHeading
        title="Ra vào"
        description={`Lượt check-in/check-out tại ${branchName}.`}
        action={
          <Button onClick={() => setManual({ memberId: 0, action: "in" })}>
            <DoorIcon className="size-5" />
            Check in/out thủ công
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <BranchSelect branches={options.data?.branches ?? []} value={branchId}
          onChange={(id) => { selectBranch(id); setNotice(""); }} />
        <CatalogField label="Ngày" id="checkin-date">
          <Input id="checkin-date" type="date" value={date} max={isoDate(0)}
            onChange={(event) => setDate(event.target.value || isoDate(0))} />
        </CatalogField>
        <CatalogField label="Vào từ" id="checkin-from-hour">
          <select id="checkin-from-hour" className={selectClass} value={fromHour}
            onChange={(event) => {
              const hour = Number(event.target.value);
              setFromHour(hour);
              if (hour >= toHour) setToHour(hour + 1);
            }}>
            {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}
          </select>
        </CatalogField>
        <CatalogField label="Đến trước" id="checkin-to-hour">
          <select id="checkin-to-hour" className={selectClass} value={toHour}
            onChange={(event) => setToHour(Number(event.target.value))}>
            {Array.from({ length: 24 - fromHour }, (_, index) => fromHour + index + 1)
              .map((hour) => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}
          </select>
        </CatalogField>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Đang trong chi nhánh"
          value={summary.data?.inside_now ?? "—"}
          hint={summary.data ? `Sức chứa ${summary.data.capacity}` : undefined}
        />
        <StatCard label="Lượt vào hôm nay" value={summary.data?.entries_today ?? "—"} />
        <StatCard
          label="Lượt ra hôm nay"
          value={summary.data?.exits_today ?? "—"}
          hint={summary.data ? `${summary.data.active_gates} cửa đang hoạt động` : undefined}
        />
      </div>

      {notice && <p role="status" className="text-sm text-gray-600">{notice}</p>}

      {olderOpen.length > 0 && (
        <SectionCard
          title="Chưa check-out từ những ngày trước"
          description="Hội viên có lượt vào chưa đóng sẽ không quét vào lại được. Ghi giờ ra nếu hội viên đã rời chi nhánh."
        >
          <CheckinTable rows={olderOpen} showDate onCheckOut={checkOut} />
        </SectionCard>
      )}

      <SectionCard
        title={`Lượt ra vào ngày ${formatDate(date)}`}
        description="Lượt chưa có giờ ra là hội viên đang trong chi nhánh; mỗi hội viên chỉ có tối đa một lượt như vậy."
      >
        <ResourceState loading={visits.loading} error={visits.error || summary.error} onRetry={() => { visits.reload(); summary.reload(); }} />
        {visits.data && (visits.data.length
          ? <CheckinTable rows={visits.data} onCheckOut={checkOut} />
          : <CardDescription>Chưa có lượt ra vào nào trong khung giờ này.</CardDescription>)}
        {visits.data?.length === VISIT_LIMIT && (
          <CardDescription>Chỉ hiện {VISIT_LIMIT} lượt mới nhất. Hãy thu hẹp khung giờ để xem các lượt còn lại.</CardDescription>
        )}
      </SectionCard>

      <GateSettings branchId={branchId} />

      {manual && (
        <ManualCheckinDialog
          key={`${manual.memberId}-${manual.action}`}
          branchId={branchId}
          initialMemberId={manual.memberId}
          initialAction={manual.action}
          onClose={() => setManual(null)}
          onDone={(message) => { setManual(null); setNotice(message); }}
        />
      )}
    </div>
  );
}
