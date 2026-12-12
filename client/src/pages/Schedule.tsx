import { useCallback, useEffect, useState } from 'react';
import { ptApi, type Appointment } from '@/api/staff-pt';
import { useActiveMember } from '@/data/member-characters';
import { PageHeading } from '@/components/shared/MemberPage';
import AppointmentCalendar from '@/components/shared/AppointmentCalendar';
import BookingDialog from './schedule/BookingDialog';

export default function Schedule() {
  const member = useActiveMember();
  const memberId = member ? Number(member.id.replace(/\D/g, '')) : 0;
  const [rows, setRows] = useState<Appointment[]>([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    if (!memberId) return;
    try { setRows(await ptApi.appointments({ member_id: memberId })); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không tải được lịch.'); }
  }, [memberId]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  return <div className="space-y-6">
    <PageHeading title="Lịch tập" description="Đặt lịch PT và theo dõi các buổi tập của bạn." />
    {error && <p role="alert" className="text-red-600">{error}</p>}
    <AppointmentCalendar rows={rows} onBook={() => setOpen(true)} onChanged={load} />
    {open && <BookingDialog open onOpenChange={setOpen} onBooked={load} />}
  </div>;
}
