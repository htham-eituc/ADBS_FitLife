import {useSyncExternalStore} from 'react';
let branch=1;
try{const saved=Number(sessionStorage.getItem('fitlife.active-branch'));if(Number.isInteger(saved)&&saved>0)branch=saved;}catch{/* Keep default. */}
const listeners=new Set<()=>void>();
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
export const getActiveBranch=()=>branch;
export const useActiveBranch=()=>useSyncExternalStore(subscribe,getActiveBranch);
export function selectBranch(id:number){if(!Number.isInteger(id)||id<1)return;branch=id;try{sessionStorage.setItem('fitlife.active-branch',String(id));}catch{/* Keep in memory. */}listeners.forEach(fn=>fn());}
