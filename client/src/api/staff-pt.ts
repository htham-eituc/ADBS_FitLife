import { request } from './http';
export type Staff = {staff_id:number;full_name:string;phone:string;position:string|null;branch_id:number|null;branch_name:string|null;start_date:string|null;base_salary:number|null;avg_rating:number|null};
export type StaffHistory={assignments:{branch_id:number;branch_name:string;position:string;start_date:string;end_date:string|null}[];salaries:{effective_date:string;base_salary:number}[]};
export type Appointment={appointment_id:number;member_plan_id:number;trainer_id:number;branch_id:number;appt_date:string;start_time:string;status:string;member_id:number;member_name:string;trainer_name:string;branch_name:string;plan_name:string;remaining_sessions:number;rating:number|null;comment:string|null};
export type Slot={trainer_id:number;trainer_name:string;start_time:string;avg_rating:number|null};
export type Commission={trainer_id:number;trainer_name:string;branch_id:number;branch_name:string;completed_sessions:number;rate:number|null;commission:number|null};
const json=(value:unknown)=>JSON.stringify(value);
export const staffApi={
 list:(branch?:number)=>request<Staff[]>('/staff'+(branch?'?branch_id='+branch:'')),
 get:(id:number)=>request<Staff>('/staff/'+id),
 history:(id:number)=>request<StaffHistory>(`/staff/${id}/history`),
 create:(v:object)=>request<Staff>('/staff',{method:'POST',body:json(v)}),
 update:(id:number,v:object)=>request<Staff>(`/staff/${id}`,{method:'PUT',body:json(v)}),
 transfer:(id:number,v:object)=>request<Staff>(`/staff/${id}/transfer`,{method:'POST',body:json(v)}),
 end:(id:number,end_date:string)=>request<Staff>(`/staff/${id}/end-assignment`,{method:'POST',body:json({end_date})}),
 remove:(id:number)=>request<void>(`/staff/${id}`,{method:'DELETE'}),
};
export const ptApi={
 appointments:(filter:{branch_id?:number;member_id?:number;trainer_id?:number}={})=>request<Appointment[]>('/pt/appointments?'+new URLSearchParams(Object.entries(filter).map(([k,v])=>[k,String(v)]))),
 availability:(branch_id:number,appt_date:string,member_id?:number)=>request<Slot[]>(`/pt/availability?branch_id=${branch_id}&appt_date=${appt_date}${member_id ? `&member_id=${member_id}` : ''}`),
 book:(v:{member_plan_id:number;trainer_id:number;branch_id:number;appt_date:string;start_time:string})=>request<{appointment_id:number}>('/pt/appointments',{method:'POST',body:json(v)}),
 cancel:(id:number)=>request<void>(`/pt/appointments/${id}/cancel`,{method:'POST'}),
 complete:(id:number,trainer_id:number)=>request<void>(`/pt/appointments/${id}/complete`,{method:'POST',body:json({trainer_id})}),
 review:(id:number,v:{member_id:number;rating:number;comment:string})=>request<void>(`/pt/appointments/${id}/review`,{method:'POST',body:json(v)}),
 reviews:(trainer_id:number)=>request<{appointment_id:number;rating:number;comment:string|null;reviewed_at:string;member_name:string}[]>(`/pt/trainers/${trainer_id}/reviews`),
 commissions:(year:number,month:number)=>request<Commission[]>(`/pt/commissions?year=${year}&month=${month}`),
 rates:()=>request<{year:number;month:number;rate:number}[]>('/pt/commission-rates'),
 setRate:(year:number,month:number,rate:number)=>request<{year:number;month:number;rate:number}>(`/pt/commission-rates/${year}/${month}`,{method:'PUT',body:json({rate})}),
};
