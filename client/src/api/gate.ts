import { request } from './http';
export type GateContext={branch_id:number;name:string;capacity:number;status:string;open_time:string;close_time:string;present_count:number;today_count:number;server_time:string;gates:{gate_no:number}[]};
export type Visit={checkin_id:number;member_id:number;full_name:string;card_code:string;branch_id:number;branch_name:string;entry_gate_no:number;exit_gate_no:number|null;check_in_time:string;check_out_time:string|null};
function notify(){window.dispatchEvent(new Event('fitlife:catalog-changed'));window.dispatchEvent(new Event('fitlife:members-changed'));}
export const gateApi={
 scan:async(input:{branch_id:number;gate_no:number;card_code:string;direction:'in'|'out'})=>{const visit=await request<Visit>('/gate-scans',{method:'POST',body:JSON.stringify(input)});notify();return visit;},
 addGate:async(branch:number,gate:number)=>{await request('/branches/'+branch+'/gates',{method:'POST',body:JSON.stringify({gate_no:gate})});notify();},
 removeGate:async(branch:number,gate:number)=>{await request('/branches/'+branch+'/gates/'+gate,{method:'DELETE'});notify();},
 useSpa:async(member:number,plan:number)=>{await request('/members/'+member+'/spa-usage',{method:'POST',body:JSON.stringify({member_plan_id:plan})});notify();},
};
export const visitTime=(value:string|null)=>value?value.replace('T',' '):'Chưa check-out';
