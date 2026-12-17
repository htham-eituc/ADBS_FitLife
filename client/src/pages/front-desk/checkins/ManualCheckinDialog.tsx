import { useState } from "react";
import SketchDialog from "@/components/shared/SketchDialog";
import { CatalogField } from "@/components/shared/CatalogForm";
import { selectControlClass as selectClass } from "@/components/ui/form-styles";
import { useResource } from "@/hooks/use-resource";
import { memberCode, type Member } from "@/api/members";
import { checkinApi, clockTime, gateName, type Checkin, type Gate } from "@/api/checkins";
import { Input } from "@/components/ui/input";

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
  const [memberQuery, setMemberQuery] = useState(initialMemberId ? memberCode(initialMemberId) : "");
  const [gateNo, setGateNo] = useState(0);
  const [action, setAction] = useState<ManualAction>(initialAction);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const activeGates = (gates.data ?? []).filter((gate) => gate.status === "Hoạt động");
  // A suspended gate can still record a manual exit for someone already inside.
  const usableGates = action === "out" && !activeGates.length ? gates.data ?? [] : activeGates;
  const selectedGate = usableGates.some((gate) => gate.gate_no === gateNo) ? gateNo : usableGates[0]?.gate_no ?? 0;
  const selectedMember = members.data?.find((member) => member.member_id === memberId);
  const normalizedQuery = memberQuery.trim().toLocaleLowerCase("vi");
  const matchingMembers = normalizedQuery
    ? (members.data ?? []).filter((member) => memberCode(member.member_id).toLocaleLowerCase("vi").includes(normalizedQuery))
    : [];
  const chooseMember = (member: Member) => {
    setMemberId(member.member_id);
    setMemberQuery(memberCode(member.member_id));
    setError("");
  };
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
      <CatalogField label="Mã hội viên" id="manual-member">
        <Input id="manual-member" type="search" autoComplete="off" disabled={busy || members.loading}
          placeholder={members.loading ? "Đang tải hội viên…" : "Nhập mã hội viên, ví dụ HV0001"}
          className="rounded-lg border border-gray-300 bg-white placeholder:text-gray-400 focus:border-gray-500 focus:ring-gray-200"
          value={memberQuery} aria-autocomplete="list" aria-expanded={!!normalizedQuery && !selectedMember && matchingMembers.length > 0}
          aria-controls="manual-member-suggestions" aria-describedby="manual-member-help"
          onChange={(event) => { setMemberQuery(event.target.value); setMemberId(0); setError(""); }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !selectedMember && matchingMembers.length === 1) {
              event.preventDefault();
              chooseMember(matchingMembers[0]);
            }
          }} />
        {!!normalizedQuery && !selectedMember && !members.loading && !members.error && matchingMembers.length > 0 && (
          <ul id="manual-member-suggestions" role="listbox" aria-label="Gợi ý hội viên"
            className="max-h-56 divide-y overflow-y-auto rounded-lg border border-gray-200 bg-white">
            {matchingMembers.slice(0, 8).map((member) => (
              <li key={member.member_id}>
                <button type="button" role="option" aria-selected={false} disabled={busy}
                  className="w-full px-4 py-3 text-left text-sm hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:outline-2 focus-visible:outline-gray-500 disabled:opacity-50"
                  onClick={() => chooseMember(member)}>
                  <span className="font-medium">{memberCode(member.member_id)}</span>
                  <span className="text-gray-600"> — {member.full_name} — {member.phone}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p id="manual-member-help" className="text-xs text-gray-500">
          {selectedMember
            ? `Đã chọn: ${memberCode(selectedMember.member_id)} — ${selectedMember.full_name}`
            : !normalizedQuery
              ? "Nhập mã hội viên để xem gợi ý."
              : members.loading
                ? "Đang tải danh sách hội viên…"
                : members.error
                  ? members.error
                  : matchingMembers.length === 0
                    ? "Không tìm thấy mã hội viên phù hợp."
                    : matchingMembers.length > 8
                      ? "Có nhiều kết quả; nhập thêm ký tự để tìm chính xác hơn."
                      : matchingMembers.length === 1
                        ? "Chọn hội viên trong gợi ý hoặc nhấn Enter."
                        : "Chọn đúng hội viên trong danh sách gợi ý."}
        </p>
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
