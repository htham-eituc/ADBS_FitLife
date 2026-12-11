import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { UserIcon } from "@/icons/user";
import { BRANCH_NAMES } from "@/data/branch";
import { TIERS } from "@/data/tiers";
import { DEFAULT_MEMBER_ID, createMemberCharacter, selectMemberCharacter, useActiveMember, useMemberCharacters, type MemberTier } from "@/data/member-characters";

export default function MemberAccountPicker({ onClose }: { onClose: () => void }) {
  const characters = useMemberCharacters();
  const active = useActiveMember();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [branch, setBranch] = useState(BRANCH_NAMES[0]);
  const [tier, setTier] = useState<MemberTier>(TIERS[0].name);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const enter = (id: string) => {
    selectMemberCharacter(id);
    onClose();
  };
  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    try {
      const character = createMemberCharacter(name, { email, phone, branch, tier });
      setNotice("Đã thêm " + character.name + ". Chọn thẻ hội viên để bắt đầu.");
      setCreateOpen(false);
      setName(""); setEmail(""); setPhone(""); setBranch(BRANCH_NAMES[0]); setTier(TIERS[0].name);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không tạo được hội viên."); }
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader className="pr-8">
          <DialogTitle className="text-2xl">Chọn hội viên</DialogTitle>
          <DialogDescription>Chọn thẻ hội viên.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {characters.map((character) => (
            <button key={character.id} type="button" onClick={() => enter(character.id)}
              className="flex min-h-48 min-w-0 flex-col items-start gap-3 rounded-[20px] border border-black/10 p-5 text-left transition-colors hover:border-black hover:bg-[#F2F0F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
              aria-label={"Nhập vai " + character.name}>
              <span className="flex size-12 items-center justify-center rounded-full bg-[#F0F0F0]"><UserIcon className="size-6" /></span>
              <span className="w-full break-words text-base font-semibold text-black">{character.name}</span>
              <span className="text-xs text-black/60">{character.branch} · {character.tier}</span>
              {character.id === DEFAULT_MEMBER_ID && <span className="text-xs font-medium text-black/60">Tài khoản mặc định</span>}
              <span className="mt-auto text-xs font-medium text-black">{active?.id === character.id ? "Đang sử dụng" : "Nhập vai →"}</span>
            </button>
          ))}
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger render={<button type="button" />} aria-label="Thêm hội viên"
              onClick={() => setError("")}
              className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-black/20 p-5 text-black/60 transition-colors hover:border-black hover:bg-[#F2F0F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">
              <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-[#F0F0F0] text-4xl font-light">+</span>
              <span className="text-sm font-medium">Thêm hội viên</span>
            </DialogTrigger>
            <DialogContent className="max-h-[85dvh] overflow-y-auto">
              <DialogHeader className="pr-8"><DialogTitle>Thêm hội viên mới</DialogTitle><DialogDescription>Nhập thông tin hội viên để tạo thẻ nhập vai.</DialogDescription></DialogHeader>
              <form onSubmit={create} className="space-y-4">
                <div className="space-y-2"><label htmlFor="member-name" className="text-sm font-medium">Tên hội viên</label><Input id="member-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} placeholder="Hội viên 2 - Minh Anh" /></div>
                <div className="space-y-2"><label htmlFor="member-email" className="text-sm font-medium">Email</label><Input id="member-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} placeholder="minhanh@example.com" /></div>
                <div className="space-y-2"><label htmlFor="member-phone" className="text-sm font-medium">Số điện thoại</label><Input id="member-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required maxLength={20} placeholder="0901234567" /></div>
                <div className="space-y-2"><label htmlFor="member-branch" className="text-sm font-medium">Chi nhánh</label><select id="member-branch" value={branch} onChange={(event) => setBranch(event.target.value)} required className="h-12 w-full rounded-full border border-black/10 bg-[#F0F0F0] px-4 text-sm">{BRANCH_NAMES.map((value) => <option key={value} value={value}>{value}</option>)}</select></div>
                <div className="space-y-2">
                  <label htmlFor="member-tier" className="text-sm font-medium">Hạng hội viên</label>
                  <select id="member-tier" value={tier} required
                    onChange={(event) => setTier(event.target.value as MemberTier)}
                    className="h-12 w-full rounded-full border border-black/10 bg-[#F0F0F0] px-4 text-sm">
                    {TIERS.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                  </select>
                </div>
                {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
                <div className="flex justify-end gap-3 pt-2"><Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Hủy</Button><Button type="submit">Tạo hội viên</Button></div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        <p role="status" className="text-sm text-black/60">{notice}</p>
      </DialogContent>
    </Dialog>
  );
}
