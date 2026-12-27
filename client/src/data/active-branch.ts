import {useSyncExternalStore} from 'react';
import {request} from '@/api/http';

type BranchOption={branch_id:number;name:string};
const storageKey='fitlife.active-branch';
let selected=0;
try{const saved=Number(sessionStorage.getItem(storageKey));if(Number.isInteger(saved)&&saved>0)selected=saved;}catch{/* Keep selection in memory. */}
// Zero means unresolved/empty; saved IDs must be verified before use.
let branch=0;
let branches:BranchOption[]=[];
let state={loading:true,error:''};
let pending:Promise<void>|null=null;
let loaded=false;
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(fn=>fn());
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
const persist=()=>{try{if(branch)sessionStorage.setItem(storageKey,String(branch));else sessionStorage.removeItem(storageKey);}catch{/* Keep selection in memory. */}};
export const getActiveBranch=()=>branch;
export const useActiveBranch=()=>useSyncExternalStore(subscribe,getActiveBranch);
export const useBranchLoadState=()=>useSyncExternalStore(subscribe,()=>state);

export function refreshBranches():Promise<void>{
 if(pending)return pending;
 state={loading:true,error:''};notify();
 pending=request<BranchOption[]>('/pt/branches').then(rows=>{
  branches=[...rows].sort((a,b)=>a.branch_id-b.branch_id);
  loaded=true;
  branch=branches.find(row=>row.branch_id===selected)?.branch_id??branches[0]?.branch_id??0;
  selected=branch;
  persist();
 }).catch(cause=>{
  state={loading:true,error:cause instanceof Error?cause.message:'Không tải được chi nhánh.'};
  throw cause;
 }).finally(()=>{
  pending=null;state={...state,loading:false};notify();
 });
 return pending;
}

export function selectBranch(id:number){
 if(!Number.isInteger(id)||id<1)return;
 if(!loaded){selected=id;return;}
 if(!branches.some(row=>row.branch_id===id))return;
 selected=id;branch=id;persist();notify();
}
