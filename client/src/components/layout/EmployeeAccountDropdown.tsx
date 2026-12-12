import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown';
import { UserIcon } from '@/icons/user';
import { getPagePath } from '@/layouts/routes';
import { roleLabel } from '@/layouts/navigation';
import { selectEmployee, useEmployeeAccounts, type EmployeeRole } from '@/data/employee-accounts';

const EMPLOYEES_PER_PAGE = 10;

export default function EmployeeAccountDropdown({ role }: { role: EmployeeRole }) {
  const { candidates, active, loading, error, reload } = useEmployeeAccounts(role);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(EMPLOYEES_PER_PAGE);
  const visibleCandidates = candidates.slice(0, visibleCount);
  const label = active?.full_name ?? 'Chọn nhân viên';
  return <>
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger
        aria-label={'Hồ sơ nhân viên: ' + label}
        title={label}
        className="flex items-center gap-1 rounded-full p-1 hover:bg-[#F0F0F0]"
      >
        <UserIcon className="size-5 sm:size-6" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={12}>
        <div className="max-w-72 px-3 py-2">
          <p className="break-words text-sm font-semibold text-black">{label}</p>
          <p className="mt-1 text-xs text-black/60">{roleLabel(role)}{active?.branch_name ? ` · ${active.branch_name}` : ''}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem closeOnClick onClick={() => { setMenuOpen(false); setVisibleCount(EMPLOYEES_PER_PAGE); setPickerOpen(true); }}>
          Đổi tài khoản nhân viên
        </DropdownMenuItem>
        {role === 'manager' && <DropdownMenuItem render={<Link to={getPagePath('manager', 'staff')} />}>
          Quản lý nhân sự
        </DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
    <Dialog open={pickerOpen} onOpenChange={open => {
      setPickerOpen(open);
      if (open) setVisibleCount(EMPLOYEES_PER_PAGE);
    }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Chọn nhân viên</DialogTitle>
          <DialogDescription>Chọn tài khoản {roleLabel(role).toLowerCase()} đang sử dụng.</DialogDescription>
        </DialogHeader>
        {loading && <p role="status">Đang tải nhân viên…</p>}
        {error && <div className="flex items-center gap-3"><p role="alert" className="text-red-600">{error}</p><Button variant="outline" onClick={() => void reload().catch(() => {})}>Thử lại</Button></div>}
        {!loading && !error && !candidates.length && <p>Chưa có nhân viên đang làm việc ở vai trò này.</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCandidates.map(employee => <button
            key={employee.staff_id}
            type="button"
            onClick={() => { selectEmployee(role, employee.staff_id); setPickerOpen(false); }}
            className="flex min-h-44 flex-col items-start gap-3 rounded-[20px] border border-black/10 p-5 text-left hover:border-black hover:bg-[#F2F0F1]"
            aria-label={'Chọn nhân viên ' + employee.full_name}
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-[#F0F0F0]"><UserIcon className="size-6" /></span>
            <span className="break-words font-semibold">{employee.full_name}</span>
            <span className="text-xs text-black/60">NV{employee.staff_id} · {employee.branch_name ?? 'Chưa phân công'}</span>
            <span className="mt-auto text-xs font-medium">{active?.staff_id === employee.staff_id ? 'Đang sử dụng' : 'Chọn tài khoản'}</span>
          </button>)}
          {role === 'manager' && <Link to={getPagePath('manager', 'staff')} onClick={() => setPickerOpen(false)} className="flex min-h-44 flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-black/20 p-5 text-center hover:border-black hover:bg-[#F2F0F1]">
            <span className="text-4xl font-light">+</span><span className="text-sm font-medium">Thêm hoặc quản lý nhân viên</span>
          </Link>}
        </div>
        {candidates.length > EMPLOYEES_PER_PAGE && <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-black/60">Đang hiển thị {visibleCandidates.length} / {candidates.length} tài khoản</p>
          {visibleCount < candidates.length && <Button type="button" variant="outline" onClick={() => setVisibleCount(count => count + EMPLOYEES_PER_PAGE)}>Tải thêm</Button>}
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
