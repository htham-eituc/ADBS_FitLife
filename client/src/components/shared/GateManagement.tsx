import { useState } from 'react';
import { Toast } from '@base-ui/react/toast';
import { gateApi, type GateContext } from '@/api/gate';
import { useResource } from '@/hooks/use-resource';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
export default function GateManagement({branchId}:{branchId:number}){
 const context=useResource<GateContext>('/gate-context?branch_id='+branchId);
 const [number,setNumber]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const toast=Toast.useToastManager();
 const act=async(gate:number,remove=false)=>{
  if(busy)return;
  if(!Number.isInteger(gate)||gate<1||gate>2147483647){setError('Số cửa phải là số nguyên dương.');return;}
  setBusy(true);setError('');try{if(remove)await gateApi.removeGate(branchId,gate);else await gateApi.addGate(branchId,gate);setNumber('');context.reload();toast.add({title:'Cửa kiểm soát',description:remove?'Đã xóa cửa.':'Đã thêm cửa vào DB.'});}catch(cause){setError(cause instanceof Error?cause.message:'Không cập nhật được cửa.');}finally{setBusy(false);}
 };
 return <div className="space-y-2 rounded-lg border border-gray-200 p-4">
  <label htmlFor="branch-new-gate" className="block text-sm font-medium">Cửa kiểm soát</label>
  <div className="flex gap-2"><Input id="branch-new-gate" className="rounded-lg" placeholder="Số cửa mới, ví dụ: 1" value={number} onChange={event=>setNumber(event.target.value)} disabled={busy}/><Button type="button" variant="outline" disabled={busy||!number.trim()} onClick={()=>{void act(Number(number));}}>Thêm cửa</Button></div>
  {context.data?.gates.map(gate=><div key={gate.gate_no} className="flex items-center justify-between text-sm"><span>Cửa {gate.gate_no}</span><Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>{void act(gate.gate_no,true);}}>Xóa</Button></div>)}
  {!context.loading&&!context.data?.gates.length&&<p className="text-sm text-gray-500">Chưa có cửa kiểm soát.</p>}
  {(error||context.error)&&<p role="alert" className="text-sm text-red-600">{error||context.error}</p>}
 </div>;
}
