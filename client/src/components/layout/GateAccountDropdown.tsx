import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import { DoorIcon } from "@/icons/door";
import type { Options } from "@/api/catalog";
import { CHECKINS_CHANGED, gateApi, gateName, type Gate } from "@/api/checkins";
import { BranchSelect } from "@/components/shared/CatalogForm";
import { FormInput } from "@/components/shared/StaffPage";
import { useActiveBranch } from "@/data/active-branch";
import { findActiveGate, selectGate, useActiveGateNo } from "@/data/gate-accounts";
import { useResource } from "@/hooks/use-resource";

const GATES_PER_PAGE = 9;

// Thêm cửa mới ngay trong bảng chọn; database tự cấp số cửa tiếp theo của chi nhánh.
function CreateGateDialog({ initialBranchId, onClose, onCreated }: {
  initialBranchId: number;
  onClose: () => void;
  onCreated: (gate: Gate) => void;
}) {
  const options = useResource<Options>("/catalog/options");
  const [branchId, setBranchId] = useState(initialBranchId);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      onCreated(await gateApi.create(branchId, description));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thêm được cửa.");
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent>
        <DialogHeader className="pr-8">
          <DialogTitle>Thêm cửa mới</DialogTitle>
          <DialogDescription>Số cửa được cấp tự động theo chi nhánh.</DialogDescription>
        </DialogHeader>
        <form onSubmit={create} className="space-y-4">
          <BranchSelect id="new-gate-branch" branches={options.data?.branches ?? []} value={branchId} onChange={setBranchId} />
          <FormInput id="new-gate-description" label="Mô tả (không bắt buộc)" maxLength={100}
            value={description} onChange={(event) => setDescription(event.target.value)} />
          {(error || options.error) && <p role="alert" className="text-sm text-red-600">{error || options.error}</p>}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Hủy</Button>
            <Button type="submit" disabled={saving || !options.data}>{saving ? "Đang thêm…" : "Thêm cửa"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function GateAccountDropdown() {
  const gates = useResource<Gate[]>("/gates");
  const branchId = useActiveBranch();
  const gateNo = useActiveGateNo();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(GATES_PER_PAGE);
  const accounts = gates.data ?? [];
  const visibleAccounts = accounts.slice(0, visibleCount);
  const active = findActiveGate(accounts, branchId, gateNo);
  const label = active ? gateName(active.gate_no) : "Chọn cửa";
  const { reload } = gates;

  useEffect(() => {
    window.addEventListener(CHECKINS_CHANGED, reload);
    return () => window.removeEventListener(CHECKINS_CHANGED, reload);
  }, [reload]);

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger
          aria-label={`Tài khoản cửa: ${label}${active ? ` - ${active.branch_name}` : ""}`}
          title={label}
          className="flex items-center gap-1 rounded-full p-1 hover:bg-[#F0F0F0]"
        >
          <DoorIcon className="size-5 sm:size-6" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={12}>
          <div className="max-w-72 px-3 py-2">
            <p className="break-words text-sm font-semibold text-black">{label}</p>
            <p className="mt-1 text-xs text-black/60">
              Cửa kiểm soát{active ? ` · ${active.branch_name}` : ""}
            </p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            closeOnClick
            onClick={() => {
              setMenuOpen(false);
              setVisibleCount(GATES_PER_PAGE);
              setPickerOpen(true);
            }}
          >
            Đổi tài khoản cửa
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader className="pr-8">
            <DialogTitle>Chọn cửa kiểm soát</DialogTitle>
            <DialogDescription>
              Mỗi cửa của chi nhánh là một tài khoản. Cửa tạm ngưng không chọn được.
            </DialogDescription>
          </DialogHeader>
          {gates.loading && !accounts.length && <p role="status">Đang tải danh sách cửa…</p>}
          {gates.error && (
            <div className="flex flex-wrap items-center gap-3">
              <p role="alert" className="text-red-600">{gates.error}</p>
              <Button type="button" variant="outline" onClick={reload}>Thử lại</Button>
            </div>
          )}
          {gates.data && !accounts.length && (
            <p>Chưa có cửa nào. Bấm dấu cộng để thêm.</p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleAccounts.map((gate) => {
              const usable = gate.status === "Hoạt động";
              const current = active?.branch_id === gate.branch_id && active.gate_no === gate.gate_no;
              return (
                <button
                  key={`${gate.branch_id}-${gate.gate_no}`}
                  type="button"
                  disabled={!usable}
                  onClick={() => {
                    selectGate(gate);
                    setPickerOpen(false);
                  }}
                  className="flex min-h-44 min-w-0 flex-col items-start gap-3 rounded-[20px] border border-black/10 p-5 text-left hover:border-black hover:bg-[#F2F0F1] disabled:pointer-events-none disabled:opacity-50"
                  aria-label={`Chọn ${gateName(gate.gate_no)} - ${gate.branch_name}`}
                >
                  <span className="flex size-12 items-center justify-center rounded-full bg-[#F0F0F0]">
                    <DoorIcon className="size-6" />
                  </span>
                  <span className="w-full break-words font-semibold">{gateName(gate.gate_no)}</span>
                  <span className="w-full break-words text-xs text-black/60">
                    {gate.branch_name}{gate.description ? ` · ${gate.description}` : ""}
                  </span>
                  <span className="mt-auto text-xs font-medium">
                    {!usable ? "Tạm ngưng" : current ? "Đang sử dụng" : "Chọn tài khoản"}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="flex min-h-44 flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-black/20 p-5 text-black/60 hover:border-black hover:bg-[#F2F0F1]"
              aria-label="Thêm cửa mới"
            >
              <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-[#F0F0F0] text-4xl font-light">+</span>
              <span className="text-sm font-medium">Thêm cửa</span>
            </button>
          </div>
          {visibleCount < accounts.length && (
            <Button type="button" variant="outline" className="mx-auto"
              onClick={() => setVisibleCount((count) => count + GATES_PER_PAGE)}>
              Tải thêm
            </Button>
          )}
          {createOpen && (
            <CreateGateDialog
              initialBranchId={branchId}
              onClose={() => setCreateOpen(false)}
              onCreated={(gate) => {
                selectGate(gate);
                setCreateOpen(false);
                setPickerOpen(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
