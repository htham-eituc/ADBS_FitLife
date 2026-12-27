import { useEffect, useState, type FormEvent } from 'react';
import { staffApi, type Staff, type StaffHistory } from '@/api/staff-pt';
import { request } from '@/api/http';
import { useActiveBranch } from '@/data/active-branch';
import { Button } from '@/components/ui/button';
import { InfoCell, InfoTable, PageHeading } from '@/components/shared/MemberPage';
import { SectionCard } from '@/components/shared/StaffPage';
import FormDialog from '@/components/shared/FormDialog';
import { TableRow } from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown';
import { HorizontalDotsIcon } from '@/icons/horizontal-dots';
import { SearchIcon } from '@/icons/search';
import { Input } from '@/components/ui/input';
import { PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { TableCell } from '@/components/ui/table';

const positions = ['Quản lý chi nhánh', 'Lễ tân', 'Nhân viên bán hàng', 'HLV'];
const PAGE_SIZE = 10;
type Branch = { branch_id: number; name: string };
type FormMode = 'create' | 'edit' | 'transfer' | 'end';
const today = () => new Date().toLocaleDateString('sv-SE');
function earliestTransfer(start: string | null | undefined) {
  const monthStart = today().slice(0, 8) + '01';
  if (!start) return monthStart;
  const next = new Date(start + 'T12:00:00');
  next.setDate(next.getDate() + 1);
  return [monthStart, next.toLocaleDateString('sv-SE')].sort().at(-1);
}

function emptyForm(branchId: number) {
  return {
    full_name: '',
    phone: '',
    position: 'HLV',
    branch_id: branchId,
    start_date: today(),
    base_salary: '',
    effective_date: today(),
    end_date: today(),
  };
}

function searchText(value: string | number | null | undefined) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase('vi-VN');
}

export default function Staff() {
  const activeBranch = useActiveBranch();
  const [rows, setRows] = useState<Staff[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selected, setSelected] = useState<Staff | null>(null);
  const [history, setHistory] = useState<StaffHistory | null>(null);
  const [mode, setMode] = useState<FormMode | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(() => emptyForm(activeBranch));
  const [query, setQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [page, setPage] = useState(1);

  const load = () => staffApi.list().then(setRows).catch(cause => {
    setError(cause instanceof Error ? cause.message : 'Không tải được nhân viên.');
  });

  useEffect(() => {
    void load();
    request<Branch[]>('/pt/branches').then(setBranches).catch(() => {});
  }, []);

  useEffect(() => {
    if (selected && !mode) {
      staffApi.history(selected.staff_id)
        .then(setHistory)
        .catch(cause => setError(cause instanceof Error ? cause.message : 'Không tải được lịch sử.'));
    }
  }, [selected, mode]);

  const openForm = (next: FormMode, row?: Staff) => {
    setMode(next);
    setError('');
    setHistory(null);
    setSelected(row ?? null);
    setForm(row ? {
      ...emptyForm(row.branch_id ?? activeBranch),
      full_name: row.full_name,
      phone: row.phone,
      position: row.position ?? 'HLV',
    } : emptyForm(activeBranch));
  };

  const closeDialog = () => {
    setMode(null);
    setSelected(null);
    setHistory(null);
    setError('');
  };

  const showDetails = (row: Staff) => {
    setError('');
    setHistory(null);
    setMode(null);
    setSelected(row);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !mode) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'create') {
        await staffApi.create({
          full_name: form.full_name,
          phone: form.phone,
          position: form.position,
          branch_id: form.branch_id,
          start_date: form.start_date,
          base_salary: Number(form.base_salary),
        });
      }
      if (mode === 'edit' && selected) {
        await staffApi.update(selected.staff_id, {
          full_name: form.full_name,
          phone: form.phone,
          base_salary: form.base_salary ? Number(form.base_salary) : null,
          effective_date: form.base_salary ? form.effective_date : null,
        });
      }
      if (mode === 'transfer' && selected) {
        await staffApi.transfer(selected.staff_id, {
          branch_id: form.branch_id,
          position: form.position,
          start_date: form.start_date,
        });
      }
      if (mode === 'end' && selected) {
        await staffApi.end(selected.staff_id, form.end_date);
      }
      closeDialog();
      await load();
      window.dispatchEvent(new Event('fitlife:staff-changed'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lưu được thay đổi.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: Staff) => {
    if (!window.confirm(`Xóa hồ sơ ${row.full_name}? Chỉ hồ sơ chưa có giao dịch được xóa.`)) return;
    setError('');
    try {
      await staffApi.remove(row.staff_id);
      if (selected?.staff_id === row.staff_id) closeDialog();
      await load();
      window.dispatchEvent(new Event('fitlife:staff-changed'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không xóa được nhân viên.');
    }
  };

  const formTitle = mode ? {
    create: 'Thêm nhân viên',
    edit: 'Sửa hồ sơ nhân viên',
    transfer: 'Điều chuyển nhân viên',
    end: 'Ghi nhận nghỉ việc',
  }[mode] : '';
  const formAction = mode ? {
    create: 'Tạo hồ sơ',
    edit: 'Lưu thay đổi',
    transfer: 'Áp dụng điều chuyển',
    end: 'Ghi nhận nghỉ việc',
  }[mode] : '';

  const normalizedQuery = searchText(query.trim());
  const filteredRows = rows.filter(row =>
    (!branchFilter || String(row.branch_id) === branchFilter)
    && (!positionFilter || (positionFilter === 'departed' ? !row.position : row.position === positionFilter))
    && (!normalizedQuery || [
    row.staff_id,
    row.full_name,
    row.phone,
    row.position,
    row.branch_name,
  ].some(value => searchText(value).includes(normalizedQuery))));
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const firstVisible = filteredRows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const lastVisible = Math.min(currentPage * PAGE_SIZE, filteredRows.length);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Nhân sự"
        description="Hồ sơ, phân công và điều chuyển nhân viên."
        action={<Button onClick={() => openForm('create')}>Thêm nhân viên</Button>}
      />

      {error && !mode && !selected && <p role="alert" className="text-red-600">{error}</p>}

      <SectionCard title="Nhân viên">
        <div className="flex flex-wrap items-center gap-3 px-4 pb-4 sm:px-6">
          <label className="relative block w-full sm:max-w-sm">
            <span className="sr-only">Tìm nhân viên</span>
            <SearchIcon className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-black/40" />
            <Input
              value={query}
              placeholder="Tìm theo mã, tên, điện thoại, chức vụ, chi nhánh"
              onChange={event => { setQuery(event.target.value); setPage(1); }}
              className="ps-11"
            />
          </label>
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-black/60 sm:flex-none">
            Chi nhánh
            <select className="h-12 w-full rounded-full border border-black/10 bg-white px-4 text-sm text-black sm:max-w-56" value={branchFilter} onChange={event => { setBranchFilter(event.target.value); setPage(1); }}>
              <option value="">Tất cả chi nhánh</option>
              {branches.map(branch => <option key={branch.branch_id} value={branch.branch_id}>{branch.name}</option>)}
            </select>
          </label>
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-black/60 sm:flex-none">
            Chức vụ
            <select className="h-12 w-full rounded-full border border-black/10 bg-white px-4 text-sm text-black sm:max-w-56" value={positionFilter} onChange={event => { setPositionFilter(event.target.value); setPage(1); }}>
              <option value="">Tất cả chức vụ</option>
              {positions.map(position => <option key={position} value={position}>{position}</option>)}
              <option value="departed">Đã nghỉ</option>
            </select>
          </label>
          <p className="shrink-0 text-sm text-black/60" aria-live="polite">
            {filteredRows.length ? `Hiển thị ${firstVisible}–${lastVisible} / ${filteredRows.length} nhân viên` : 'Không tìm thấy nhân viên'}
          </p>
        </div>
        <InfoTable headers={['Mã', 'Họ tên', 'Điện thoại', 'Chức vụ', 'Chi nhánh', 'Lương cơ bản', 'Tác vụ']}>
          {pageRows.length ? pageRows.map(row => <TableRow key={row.staff_id}>
            <InfoCell>{row.staff_id}</InfoCell>
            <InfoCell>{row.full_name}</InfoCell>
            <InfoCell>{row.phone}</InfoCell>
            <InfoCell>{row.position ?? 'Đã nghỉ'}</InfoCell>
            <InfoCell>{row.branch_name ?? '—'}</InfoCell>
            <InfoCell>{row.base_salary?.toLocaleString('vi-VN') ?? '—'}</InfoCell>
            <InfoCell>
              <div className="flex items-center justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => showDetails(row)}>Xem</Button>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={<Button size="icon-sm" variant="outline" aria-label={`Thao tác với ${row.full_name}`} />}
                  >
                    <HorizontalDotsIcon className="size-5" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openForm('edit', row)}>Sửa hồ sơ</DropdownMenuItem>
                    {row.position && <>
                      <DropdownMenuItem onClick={() => openForm('transfer', row)}>Điều chuyển</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => openForm('end', row)}>Nghỉ việc</DropdownMenuItem>
                    </>}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => void remove(row)}>Xóa hồ sơ</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </InfoCell>
          </TableRow>) : <TableRow><TableCell colSpan={7} className="px-6 py-10 text-center text-sm text-black/55">{query || branchFilter || positionFilter ? 'Không có nhân viên phù hợp với tìm kiếm và bộ lọc.' : 'Chưa có nhân viên.'}</TableCell></TableRow>}
        </InfoTable>
        <div className="flex flex-col gap-3 border-t border-black/5 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm text-black/60">Trang {currentPage} / {totalPages}</p>
          <div className="flex items-center gap-2 sm:justify-end">
            <PaginationPrevious
              href="#"
              size="sm"
              variant="outline"
              text="Trước"
              disabled={currentPage <= 1}
              onClick={event => { event.preventDefault(); setPage(currentPage - 1); }}
            />
            <PaginationNext
              href="#"
              size="sm"
              variant="outline"
              text="Sau"
              disabled={currentPage >= totalPages}
              onClick={event => { event.preventDefault(); setPage(currentPage + 1); }}
            />
          </div>
        </div>
      </SectionCard>

      <FormDialog
        open={Boolean(mode)}
        onOpenChange={open => { if (!open) closeDialog(); }}
        title={formTitle}
        description={selected ? `${selected.full_name} · NV${selected.staff_id}` : undefined}
        actionLabel={formAction}
        submitting={busy}
        onSubmit={submit}
      >
        <div className="grid gap-4">
          {(mode === 'create' || mode === 'edit') && <>
            <label>Họ tên
              <input className="block w-full rounded border p-2" required value={form.full_name} onChange={event => setForm({ ...form, full_name: event.target.value })} />
            </label>
            <label>Điện thoại
              <input className="block w-full rounded border p-2" required value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} />
            </label>
            <label>Lương cơ bản {mode === 'edit' && '(để trống nếu không đổi)'}
              <input className="block w-full rounded border p-2" type="number" min="0.01" step="0.01" required={mode === 'create'} value={form.base_salary} onChange={event => setForm({ ...form, base_salary: event.target.value })} />
            </label>
            {mode === 'edit' && <label>Ngày hiệu lực lương
              <input className="block w-full rounded border p-2" type="date" value={form.effective_date} onChange={event => setForm({ ...form, effective_date: event.target.value })} />
            </label>}
          </>}

          {(mode === 'create' || mode === 'transfer') && <>
            <label>Chức vụ
              <select className="block w-full rounded border p-2" value={form.position} onChange={event => setForm({ ...form, position: event.target.value })}>
                {positions.map(position => <option key={position}>{position}</option>)}
              </select>
            </label>
            <label>Chi nhánh
              <select className="block w-full rounded border p-2" value={form.branch_id} onChange={event => setForm({ ...form, branch_id: Number(event.target.value) })}>
                {branches.map(branch => <option key={branch.branch_id} value={branch.branch_id}>{branch.name}</option>)}
              </select>
            </label>
            <label>Ngày bắt đầu
              <input className="block w-full rounded border p-2" type="date" required min={mode === 'transfer' ? earliestTransfer(selected?.start_date) : undefined} max={mode === 'transfer' ? today() : undefined} value={form.start_date} onChange={event => setForm({ ...form, start_date: event.target.value })} />
            </label>
          </>}

          {mode === 'end' && <label>Ngày nghỉ
            <input className="block w-full rounded border p-2" type="date" required value={form.end_date} onChange={event => setForm({ ...form, end_date: event.target.value })} />
          </label>}
        </div>
        {error && <p role="alert" className="text-red-600">{error}</p>}
      </FormDialog>

      <FormDialog
        open={Boolean(selected && !mode)}
        onOpenChange={open => { if (!open) closeDialog(); }}
        title={selected ? `Hồ sơ nhân viên · ${selected.full_name}` : ''}
        description={selected ? `NV${selected.staff_id} · ${selected.position ?? 'Đã nghỉ'} · ${selected.branch_name ?? 'Chưa phân công'}` : undefined}
      >
        {error && <p role="alert" className="text-red-600">{error}</p>}
        {history ? <div className="space-y-5">
          <section>
            <h3 className="mb-2 font-semibold">Lịch sử phân công</h3>
            {history.assignments.length ? <ul className="space-y-2 text-sm">{history.assignments.map(assignment => (
              <li key={assignment.start_date}>
                {assignment.start_date} – {assignment.end_date ?? 'hiện tại'}: {assignment.position}, {assignment.branch_name}
              </li>
            ))}</ul> : <p className="text-sm text-black/60">Chưa có lịch sử phân công.</p>}
          </section>
          <section>
            <h3 className="mb-2 font-semibold">Lịch sử lương</h3>
            {history.salaries.length ? <ul className="space-y-2 text-sm">{history.salaries.map(salary => (
              <li key={salary.effective_date}>{salary.effective_date}: {salary.base_salary.toLocaleString('vi-VN')} ₫</li>
            ))}</ul> : <p className="text-sm text-black/60">Chưa có lịch sử lương.</p>}
          </section>
        </div> : !error && <p role="status" className="text-sm text-black/60">Đang tải hồ sơ…</p>}
      </FormDialog>
    </div>
  );
}
