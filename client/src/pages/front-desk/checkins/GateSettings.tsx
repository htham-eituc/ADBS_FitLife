import { useEffect, useState } from "react";
import { InfoCell, InfoTable } from "@/components/shared/MemberPage";
import { SectionCard } from "@/components/shared/StaffPage";
import { ResourceState } from "@/components/shared/CatalogForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableRow } from "@/components/ui/table";
import { useResource } from "@/hooks/use-resource";
import { CHECKINS_CHANGED, gateApi, gateName, type Gate } from "@/api/checkins";

// Cấu hình cửa kiểm soát của chi nhánh: thêm cửa, tạm ngưng / bật lại, xóa cửa chưa dùng.
export default function GateSettings({ branchId }: { branchId: number }) {
  const gates = useResource<Gate[]>(`/gates?branch_id=${branchId}`);
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    window.addEventListener(CHECKINS_CHANGED, gates.reload);
    return () => window.removeEventListener(CHECKINS_CHANGED, gates.reload);
  }, [gates.reload]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không lưu được cửa.");
    } finally {
      setBusy(false);
    }
  };

  const addGate = () => run(async () => {
    await gateApi.create(branchId, description);
    setDescription("");
  });

  return (
    <SectionCard
      title="Cửa kiểm soát"
      description="Cửa tạm ngưng sẽ từ chối mọi lượt quét. Chỉ xóa được cửa chưa có lượt ra vào."
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <label htmlFor="gate-description" className="mb-2 block text-sm font-medium">Mô tả cửa mới</label>
          <Input id="gate-description" value={description} maxLength={100} placeholder="Ví dụ: Cửa sảnh chính"
            onChange={(event) => setDescription(event.target.value)} />
        </div>
        <Button disabled={busy} onClick={addGate}>Thêm cửa</Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <ResourceState loading={gates.loading} error={gates.error} onRetry={gates.reload} />
      {gates.data && (
        <InfoTable headers={["Cửa", "Mô tả", "Trạng thái", "Lượt vào hôm nay", ""]}>
          {gates.data.map((gate) => {
            const active = gate.status === "Hoạt động";
            return (
              <TableRow key={gate.gate_no}>
                <InfoCell>{gateName(gate.gate_no)}</InfoCell>
                <InfoCell>{gate.description ?? "—"}</InfoCell>
                <InfoCell>
                  <Badge size="sm" color={active ? "success" : "warning"}>{gate.status}</Badge>
                </InfoCell>
                <InfoCell>{gate.entries_today}</InfoCell>
                <InfoCell>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" disabled={busy}
                      onClick={() => run(() => gateApi.update(gate, {
                        status: active ? "Tạm ngưng" : "Hoạt động",
                        description: gate.description,
                      }))}>
                      {active ? "Tạm ngưng" : "Bật lại"}
                    </Button>
                    <Button size="sm" variant="outline" disabled={busy || gate.has_visits}
                      title={gate.has_visits ? "Cửa đã có lượt ra vào" : undefined}
                      onClick={() => {
                        if (window.confirm(`Xóa ${gateName(gate.gate_no)}?`)) void run(() => gateApi.remove(gate));
                      }}>
                      Xóa
                    </Button>
                  </div>
                </InfoCell>
              </TableRow>
            );
          })}
        </InfoTable>
      )}
    </SectionCard>
  );
}
