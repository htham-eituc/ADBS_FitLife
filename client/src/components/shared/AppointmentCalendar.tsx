import { useState } from 'react';
import { ptApi, type Appointment } from '@/api/staff-pt';
import Calendar from '@/pages/schedule/calendar';
import FormDialog from './FormDialog';
import { Button } from '@/components/ui/button';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/palette.css';
import '@fullcalendar/react/themes/classic/theme.css';

export default function AppointmentCalendar({ rows, onBook, onChanged, showMember = false, trainerId }: {
  rows: Appointment[]; onBook?: () => void; onChanged: () => void; showMember?: boolean; trainerId?: number;
}) {
  const [id, setId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [openedAt, setOpenedAt] = useState(() => Date.now());
  const selected = rows.find(row => row.appointment_id === id);
  const canCancel = selected?.status === 'Đã đặt' && new Date(`${selected.appt_date}T${selected.start_time}:00+07:00`).getTime() > openedAt;
  const canComplete = trainerId && selected?.trainer_id === trainerId && selected.status === 'Đã đặt'
    && new Date(`${selected.appt_date}T${selected.start_time}:00+07:00`).getTime() + 3600000 <= openedAt;
  const events = rows.map(row => ({
    id: String(row.appointment_id),
    title: showMember ? `${row.member_name} · ${row.plan_name}` : row.plan_name,
    start: `${row.appt_date}T${row.start_time}:00`,
    end: `${row.appt_date}T${String(Number(row.start_time.slice(0, 2)) + 1).padStart(2, '0')}:00:00`,
    allDay: false,
    extendedProps: { calendar: row.status === 'Đã hoàn thành' ? 'Success' : row.status === 'Hủy' ? 'Danger' : 'Primary', branch: row.branch_name, trainer: row.trainer_name, status: row.status },
  }));
  return <>
    <Calendar events={events} onBook={onBook} onSelect={event => { setOpenedAt(Date.now()); setId(Number(event.id)); setError(''); }} />
    <FormDialog open={Boolean(selected)} onOpenChange={open => { if (!open && !busy) setId(null); }} title="Chi tiết lịch PT"
      actionLabel={canCancel ? 'Hủy lịch' : undefined} submitting={busy}
      onSubmit={canCancel ? async event => {
        event.preventDefault(); if (!selected || busy) return;
        setBusy(true); setError('');
        try { await ptApi.cancel(selected.appointment_id); setId(null); onChanged(); }
        catch (cause) { setError(cause instanceof Error ? cause.message : 'Không hủy được lịch.'); }
        finally { setBusy(false); }
      } : undefined}>
      {selected && <dl className="grid gap-3 text-sm">
        <div><dt className="text-black/60">Hội viên</dt><dd>{selected.member_name}</dd></div>
        <div><dt className="text-black/60">Thời gian</dt><dd>{selected.start_time} · {selected.appt_date}</dd></div>
        <div><dt className="text-black/60">HLV / chi nhánh</dt><dd>{selected.trainer_name} · {selected.branch_name}</dd></div>
        <div><dt className="text-black/60">Gói / trạng thái</dt><dd>{selected.plan_name} · {selected.status}</dd></div>
      </dl>}
      {canComplete && <Button disabled={busy} onClick={async () => {
        if (!selected || !trainerId || busy) return;
        setBusy(true); setError('');
        try { await ptApi.complete(selected.appointment_id, trainerId); setId(null); onChanged(); }
        catch (cause) { setError(cause instanceof Error ? cause.message : 'Không hoàn thành được buổi tập.'); }
        finally { setBusy(false); }
      }}>Hoàn thành buổi tập</Button>}
      {error && <p role="alert" className="text-red-600">{error}</p>}
    </FormDialog>
  </>;
}
