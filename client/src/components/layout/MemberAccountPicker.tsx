import { Toast } from "@base-ui/react/toast";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { UserIcon } from "@/icons/user";
import { emptyMemberForm } from "@/api/members";
import MemberFields from "@/pages/front-desk/members/MemberFields";
import { createMemberCharacter, selectMemberCharacter, useActiveMember, useMemberCharacters, refreshMemberCharacters } from "@/data/member-characters";

const ACCOUNTS_PER_PAGE = 9;

export default function MemberAccountPicker({ onClose }: { onClose: () => void }) {
  const characters = useMemberCharacters();
  const active = useActiveMember();
  const [visibleCount, setVisibleCount] = useState(ACCOUNTS_PER_PAGE);
  const visibleCharacters = characters.slice(0, visibleCount);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ ...emptyMemberForm });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [error, setError] = useState("");
  const toast = Toast.useToastManager();
  const notify = (description: string) => { toast.add({ title: "Thành công", description }); };
  useEffect(() => {
    let cancelled = false;
    refreshMemberCharacters()
      .catch((cause) => {
        if (!cancelled) setLoadError(cause instanceof Error ? cause.message : "Không tải được danh sách hội viên.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [loadAttempt]);
  const enter = (id: string) => {
    selectMemberCharacter(id);
    onClose();
  };
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const character = await createMemberCharacter(form);
      notify("Đã thêm " + character.name + ". Chọn thẻ hội viên để bắt đầu.");
      setVisibleCount(ACCOUNTS_PER_PAGE);
      setCreateOpen(false);
      setForm({ ...emptyMemberForm });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không tạo được hội viên."); }
    finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader className="pr-8">
          <DialogTitle className="text-2xl">Chọn hội viên</DialogTitle>
          <DialogDescription>Chọn thẻ hội viên.</DialogDescription>
        </DialogHeader>
        {loading && <p role="status" className="text-sm text-black/60">Đang tải tài khoản hội viên…</p>}
        {loadError && <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-red-600">{loadError}</p>
          <Button type="button" variant="outline" onClick={() => { setLoading(true); setLoadError(""); setLoadAttempt((attempt) => attempt + 1); }}>Thử lại</Button>
        </div>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCharacters.map((character) => (
            <button key={character.id} type="button" onClick={() => enter(character.id)}
              className="flex min-h-48 min-w-0 flex-col items-start gap-3 rounded-[20px] border border-black/10 p-5 text-left transition-colors hover:border-black hover:bg-[#F2F0F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
              aria-label={"Chọn tài khoản " + character.name}>
              <span className="flex size-12 items-center justify-center rounded-full bg-[#F0F0F0]"><UserIcon className="size-6" /></span>
              <span className="w-full break-words text-base font-semibold text-black">{character.name}</span>
              <span className="text-xs text-black/60">{character.id} · {character.tier}</span>
              <span className="mt-auto text-xs font-medium text-black">{active?.id === character.id ? "Đang sử dụng" : "Chọn tài khoản"}</span>
            </button>
          ))}
          <Dialog open={createOpen} onOpenChange={(open) => { if (!saving) setCreateOpen(open); }}>
            <DialogTrigger render={<button type="button" />} aria-label="Thêm hội viên"
              onClick={() => setError("")}
              className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-black/20 p-5 text-black/60 transition-colors hover:border-black hover:bg-[#F2F0F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">
              <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-[#F0F0F0] text-4xl font-light">+</span>
              <span className="text-sm font-medium">Thêm hội viên</span>
            </DialogTrigger>
            <DialogContent className="max-h-[85dvh] overflow-y-auto">
              <DialogHeader className="pr-8"><DialogTitle>Thêm hội viên mới</DialogTitle><DialogDescription>Nhập thông tin để đăng ký hội viên mới.</DialogDescription></DialogHeader>
              <form onSubmit={create} className="space-y-4">
                <fieldset disabled={saving} className="space-y-4">
                  <MemberFields prefix="account-member" form={form} onChange={setForm} />
                </fieldset>
                {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
                <div className="flex justify-end gap-3 pt-2"><Button type="button" variant="outline" disabled={saving} onClick={() => setCreateOpen(false)}>Hủy</Button><Button type="submit" disabled={saving}>{saving ? "Đang tạo…" : "Tạo hội viên"}</Button></div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        <div className="flex flex-col items-center gap-3">
          {/* <p role="status" className="text-sm text-black/60">
            Đang hiển thị {visibleCharacters.length} / {characters.length} tài khoản
          </p> */}
          {visibleCount < characters.length && (
            <Button type="button" variant="outline"
              onClick={() => setVisibleCount((count) => count + ACCOUNTS_PER_PAGE)}>
              Tải thêm
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
