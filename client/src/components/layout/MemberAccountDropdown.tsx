import { useState } from "react";
import { Link } from "react-router";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import { useActiveMember } from "@/data/member-characters";
import { getPagePath } from "@/layouts/routes";
import { UserIcon } from "@/icons/user";
import MemberAccountPicker from "./MemberAccountPicker";

export default function MemberAccountDropdown() {
  const member = useActiveMember();
  const [open, setOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const label = member?.name ?? "Chọn tài khoản hội viên";
  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          aria-label={"Hồ sơ hội viên: " + label}
          title={label}
          className="flex items-center gap-1 rounded-full p-1 hover:bg-[#F0F0F0]"
        >
          <UserIcon className="size-5 sm:size-6" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={12}>
          <div className="max-w-72 px-3 py-2">
            <p className="break-words text-sm font-semibold text-black">{label}</p>
            <p className="mt-1 text-xs text-black/60">
              {member ? "Tài khoản hội viên đang sử dụng" : "Chọn hoặc tạo tài khoản hội viên"}
            </p>
          </div>
          <DropdownMenuSeparator />
          {member && <DropdownMenuItem render={<Link to={getPagePath("member", "profile")} />}>
            Xem hồ sơ
          </DropdownMenuItem>}
          <DropdownMenuItem closeOnClick onClick={() => { setOpen(false); setPickerOpen(true); }}>
            Đổi tài khoản hội viên
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {pickerOpen && <MemberAccountPicker onClose={() => setPickerOpen(false)} />}
    </>
  );
}
