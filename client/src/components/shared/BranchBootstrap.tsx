import {useEffect,type ReactNode} from 'react';
import {refreshBranches,useActiveBranch,useBranchLoadState} from '@/data/active-branch';
import {Button} from '@/components/ui/button';

// Mount screens only after branch selection has been validated against the API.
export default function BranchBootstrap({children}:{children:ReactNode}){
 const branch=useActiveBranch(),{loading,error}=useBranchLoadState();
 useEffect(()=>{
  const refresh=()=>{void refreshBranches().catch(()=>{/* Render the load error below. */});};
  refresh();
  window.addEventListener('fitlife:catalog-changed',refresh);
  window.addEventListener('focus',refresh);
  return()=>{
   window.removeEventListener('fitlife:catalog-changed',refresh);
   window.removeEventListener('focus',refresh);
  };
 },[]);
 // Preserve mounted screens/forms during background refreshes.
 if(branch)return children;
 return <main className="flex min-h-dvh items-center justify-center p-6">
  <div className="space-y-4 text-center">
   <p role={error?'alert':'status'}>{error||(loading?'Đang tải chi nhánh...':'Chưa có chi nhánh nào. Vui lòng thêm chi nhánh để tiếp tục.')}</p>
   {!loading&&<Button onClick={()=>{void refreshBranches().catch(()=>{});}}>Thử lại</Button>}
  </div>
 </main>;
}
