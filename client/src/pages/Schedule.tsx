import { firstPtSlot } from "@/data/pt-availability";
import { useState } from "react";
import {useEffect} from 'react';
import {ptApi,type Appointment} from '@/api/staff-pt';
import {useActiveMember} from '@/data/member-characters';
import type {CalendarEvent} from './schedule/types';
import { PageHeading } from "@/components/shared/MemberPage";
import Calendar from "./schedule/calendar";
import BookingDialog from "./schedule/BookingDialog";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/palette.css";
import "@fullcalendar/react/themes/classic/theme.css";

export default function Schedule() {
  const member=useActiveMember();
  const [appointments,setAppointments]=useState<Appointment[]>([]);
  const [error,setError]=useState('');
  const memberId=member?Number(member.id.replace(/\D/g,'')):0;
  const load=()=>{if(memberId)ptApi.appointments({member_id:memberId}).then(setAppointments).catch(e=>setError(e.message));};
  useEffect(()=>{load();const refresh=()=>load();window.addEventListener('fitlife:pt-changed',refresh);return()=>window.removeEventListener('fitlife:pt-changed',refresh);},[memberId]);
  const events:CalendarEvent[]=appointments.map(a=>({id:String(a.appointment_id),title:a.plan_name,start:`${a.appt_date}T${a.start_time}:00`,end:`${a.appt_date}T${String(Number(a.start_time.slice(0,2))+1).padStart(2,'0')}:00:00`,allDay:false,extendedProps:{calendar:a.status==='Đã hoàn thành'?'Success':'Primary',branch:a.branch_name,trainer:a.trainer_name,status:a.status}}));
  const [selection, setSelection] = useState(firstPtSlot);
  const [bookingOpen, setBookingOpen] = useState(false);
  return (
    <div className="space-y-6">
      <PageHeading
        title="Lịch tập"
        description="Theo dõi lịch hẹn và các buổi tập của bạn."
      />
      {error&&<p role="alert" className="text-red-600">{error}</p>}
      {/* <PtAvailability
        onSelect={(slot) => {
          setSelection(slot);
          setBookingOpen(true);
        }}
      /> */}
      <Calendar
        events={events}
        onBook={() => {
          setSelection(firstPtSlot());
          setBookingOpen(true);
        }}
      />
      <BookingDialog
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        selection={selection}
        onSelectionChange={setSelection}
        onBooked={load}
      />
    </div>
  );
}
