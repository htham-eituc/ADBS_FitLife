import { useState } from "react";
import SketchDialog from "@/components/shared/SketchDialog";
import { CatalogField, selectClass } from "@/components/shared/CatalogForm";
import { useResource } from "@/hooks/use-resource";
import { memberCode, type Member } from "@/api/members";
import { checkinApi, clockTime, gateName, type Checkin, type Gate } from "@/api/checkins";

export type ManualAction = "in" | "out";

// Lễ tân ghi lượt vào / giờ ra thay cho cửa (thẻ lỗi, quên quét ra...).
// Database vẫn kiểm tra đủ điều kiện như khi quét thẻ.
export default function ManualCheckinDialog({
  branchId,
  initialMemberId,
  initialAction,
  onClose,
  onDone,
}: {
  branchId: number;
  initialMemberId: number;
  initialAction: ManualAction;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const members = useResource<Member[]>("/members");
  const gates = useResource<Gate[]>(`/gates?branch_id=${branchId}`);

  const [memberId, setMemberId] = useState(initialMemberId);
  const [gateNo, setGateNo] = useState(0);
  const [action, setAction] = useState<ManualAction>(initialAction);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const activeGates = (gates.data ?? []).filter((gate) => gate.status === "Hoạt động");
  // Cửa đều tạm ngưng thì lễ tân vẫn ghi được giờ ra cho hội viên còn bên trong.
  const usableGates = action === "out" && !activeGates.length ? gates.data ?? [] : activeGates;
  const selectedGate = usableGates.some((gate) => gate.gate_no === gateNo) ? gateNo : usableGates[0]?.gate_no ?? 0;

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const scan = { branch_id: branchId, gate_no: selectedGate, member_id: memberId };
      const visit: Checkin = action === "in" ? await checkinApi.checkIn(scan) : await checkinApi.checkOut(scan);
      onDone(action === "in"
        ? `Đã ghi lượt vào cho ${visit.full_name} lúc ${clockTime(visit.check_in_time)}.`
        : `Đã ghi giờ ra cho ${visit.full_name} lúc ${clockTime(visit.check_out_time)}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không ghi nhận được.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SketchDialog
      open
      onOpenChange={(open) => { if (!open && !busy) onClose(); }}
      title="Check in/out thủ công"
      description="Hệ thống vẫn kiểm tra gói tập, giờ mở cửa và lượt đang mở như khi quét thẻ."
      actionLabel={action === "in" ? "Ghi lượt vào" : "Ghi giờ ra"}
      onAction={submit}
      actionDisabled={busy || !memberId || !selectedGate}
    >
      <CatalogField label="Hội viên" id="manual-member">
        <select id="manual-member" className={selectClass} value={memberId || ""}
          onChange={(event) => setMemberId(Number(event.target.value))}>
          <option value="">{members.loading ? "Đang tải…" : "Chọn hội viên"}</option>
          {members.data?.map((member) => (
            <option key={member.member_id} value={member.member_id}>
              {memberCode(member.member_id)} – {member.full_name} – {member.card_code}
            </option>
          ))}
        </select>
      </CatalogField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CatalogField label="Cửa" id="manual-gate">
          <select id="manual-gate" className={selectClass} value={selectedGate || ""}
            onChange={(event) => setGateNo(Number(event.target.value))}>
            {!usableGates.length && <option value="">Không có cửa đang hoạt động</option>}
            {usableGates.map((gate) => (
              <option key={gate.gate_no} value={gate.gate_no}>
                {gateName(gate.gate_no)}{gate.description ? ` – ${gate.description}` : ""}
              </option>
            ))}
          </select>
        </CatalogField>
        <CatalogField label="Thao tác" id="manual-action">
          <select id="manual-action" className={selectClass} value={action}
            onChange={(event) => setAction(event.target.value as ManualAction)}>
            <option value="in">Ghi lượt vào</option>
            <option value="out">Ghi giờ ra</option>
          </select>
        </CatalogField>
      </div>
      {(members.error || gates.error) && <p role="alert" className="text-sm text-red-600">{members.error || gates.error}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </SketchDialog>
  );
}
