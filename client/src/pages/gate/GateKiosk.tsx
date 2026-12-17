import { useEffect, useState, type FormEvent } from "react";
import { InfoCell, InfoTable, PageHeading } from "@/components/shared/MemberPage";
import { FormInput, SectionCard, StatusBadge } from "@/components/shared/StaffPage";
import { BranchSelect, CatalogField, ResourceState } from "@/components/shared/CatalogForm";
import { selectControlClass as selectClass } from "@/components/ui/form-styles";
import { Button } from "@/components/ui/button";
import { CardDescription } from "@/components/ui/card";
import { TableRow } from "@/components/ui/table";
import { selectBranch, useActiveBranch } from "@/data/active-branch";
import { findActiveGate, selectGateNo, useActiveGateNo } from "@/data/gate-accounts";
import { useResource } from "@/hooks/use-resource";
import type { Options } from "@/api/catalog";
import {
  CHECKINS_CHANGED,
  checkinApi,
  clockTime,
  gateName,
  type BranchOccupancy,
  type Checkin,
  type Gate,
} from "@/api/checkins";

// Các điều kiện do stored procedure usp_GateCheckIn / usp_GateCheckOut kiểm tra.
const OUTCOMES = [
  { result: "Mở cửa", text: "Quét vào: ghi lượt check-in và giờ vào" },
  { result: "Mở cửa", text: "Quét ra: ghi giờ ra cho lượt đang mở" },
  { result: "Bị từ chối", text: "Không tìm thấy thẻ/QR, hoặc cửa đang tạm ngưng" },
  { result: "Bị từ chối", text: "Chi nhánh tạm đóng hoặc ngoài giờ mở cửa (chỉ áp dụng khi vào)" },
  { result: "Bị từ chối", text: "Không có gói còn hiệu lực hoặc còn lượt cho dịch vụ của chi nhánh" },
  { result: "Bị từ chối", text: "Đang có lượt vào chưa check-out, hoặc chi nhánh đã đủ sức chứa" },
];

type ScanResult = { ok: boolean; message: string; gate: string };

export default function GateKiosk() {
  const branchId = useActiveBranch();
  const options = useResource<Options>("/catalog/options");
  const summary = useResource<BranchOccupancy>(`/checkins/summary?branch_id=${branchId}`);
  const gates = useResource<Gate[]>(`/gates?branch_id=${branchId}`);
  const recent = useResource<Checkin[]>(`/checkins?branch_id=${branchId}&limit=10`);
  const activeGates = (gates.data ?? []).filter((gate) => gate.status === "Hoạt động");

  const gateNo = useActiveGateNo();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const selectedGate = findActiveGate(activeGates, branchId, gateNo)?.gate_no ?? 0;
  // Đổi tài khoản cửa thì không giữ kết quả quét của cửa trước.
  const gateKey = `${branchId}-${selectedGate}`;

  const { reload: reloadSummary } = summary;
  const { reload: reloadRecent } = recent;
  const { reload: reloadGates } = gates;
  useEffect(() => {
    const reload = () => {
      reloadSummary();
      reloadRecent();
      reloadGates();
    };
    window.addEventListener(CHECKINS_CHANGED, reload);
    return () => window.removeEventListener(CHECKINS_CHANGED, reload);
  }, [reloadSummary, reloadRecent, reloadGates]);

  const scan = async (direction: "in" | "out") => {
    if (busy || !code.trim() || !selectedGate) return;
    setBusy(true);
    try {
      const request = { branch_id: branchId, gate_no: selectedGate, card_code: code };
      const visit = direction === "in" ? await checkinApi.checkIn(request) : await checkinApi.checkOut(request);
      setResult({
        ok: true,
        gate: gateKey,
        message: direction === "in"
          ? `${visit.full_name} vào lúc ${clockTime(visit.check_in_time)}.`
          : `${visit.full_name} ra lúc ${clockTime(visit.check_out_time)}.`,
      });
      setCode("");
    } catch (cause) {
      setResult({ ok: false, gate: gateKey, message: cause instanceof Error ? cause.message : "Không xử lý được lượt quét." });
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void scan("in");
  };

  const hours = summary.data ? ` - mở cửa ${summary.data.open_time}–${summary.data.close_time}` : "";

  return (
    <div className="space-y-6">
      <PageHeading
        title="Cửa kiểm soát"
        description={`${summary.data?.branch_name ?? "Chọn chi nhánh"}${hours}.`}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCard
          title="Quét thẻ hoặc QR"
          description="Cửa gửi mã thẻ và mã cửa về hệ thống; database quyết định mở cửa hay từ chối."
        >
          <form onSubmit={submit} className="space-y-4">
            <BranchSelect branches={options.data?.branches ?? []} value={branchId}
              onChange={selectBranch} id="gate-branch" />
            <CatalogField label="Cửa" id="gate-no">
              <select id="gate-no" className={selectClass} value={selectedGate || ""}
                onChange={(event) => selectGateNo(Number(event.target.value))}>
                {!activeGates.length && <option value="">Không có cửa đang hoạt động</option>}
                {activeGates.map((gate) => (
                  <option key={gate.gate_no} value={gate.gate_no}>
                    {gateName(gate.gate_no)}{gate.description ? ` – ${gate.description}` : ""}
                  </option>
                ))}
              </select>
            </CatalogField>
            <FormInput
              id="gate-code"
              label="Mã thẻ/QR"
              placeholder="CARD001"
              autoComplete="off"
              maxLength={50}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !code.trim() || !selectedGate}>Quét vào</Button>
              <Button type="button" variant="outline" disabled={busy || !code.trim() || !selectedGate}
                onClick={() => void scan("out")}>
                Quét ra
              </Button>
            </div>
          </form>
          {result?.gate === gateKey && (
            <div role="status" className={`rounded-xl border px-4 py-3 ${result.ok ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}>
              <StatusBadge size="default" status={result.ok ? "Mở cửa" : "Bị từ chối"} />
              <p className="mt-2 text-sm text-gray-800">{result.message}</p>
            </div>
          )}
          {summary.data && (
            <CardDescription>
              Đang trong chi nhánh: {summary.data.inside_now}/{summary.data.capacity} người.
            </CardDescription>
          )}
        </SectionCard>
        <SectionCard title="Kết quả trả về">
          <InfoTable headers={["Kết quả", "Trường hợp"]}>
            {OUTCOMES.map((row) => (
              <TableRow key={row.text}>
                <InfoCell>
                  <StatusBadge status={row.result} />
                </InfoCell>
                <InfoCell>{row.text}</InfoCell>
              </TableRow>
            ))}
          </InfoTable>
          <CardDescription>
            Lượt bị từ chối không được tính là check-in.
          </CardDescription>
        </SectionCard>
      </div>

      <SectionCard title="Lượt gần đây">
        <ResourceState loading={recent.loading} error={recent.error || gates.error} onRetry={() => { recent.reload(); gates.reload(); }} />
        {recent.data && (recent.data.length ? (
          <InfoTable headers={["Cửa", "Hội viên", "Giờ vào", "Giờ ra"]}>
            {recent.data.map((row) => (
              <TableRow key={row.checkin_id}>
                <InfoCell>{gateName(row.entry_gate_no)}</InfoCell>
                <InfoCell>
                  {row.full_name}
                  <CardDescription>{row.card_code}</CardDescription>
                </InfoCell>
                <InfoCell>{clockTime(row.check_in_time)}</InfoCell>
                <InfoCell>{clockTime(row.check_out_time)}</InfoCell>
              </TableRow>
            ))}
          </InfoTable>
        ) : <CardDescription>Chưa có lượt nào ở chi nhánh này.</CardDescription>)}
      </SectionCard>
    </div>
  );
}
