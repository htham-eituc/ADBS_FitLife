import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Toast } from '@base-ui/react/toast';
import { useActiveMember } from '@/data/member-characters';
import { memberApi, toMemberForm, memberCode, type Member, type MemberInput } from '@/api/members';
import { useResource } from '@/hooks/use-resource';
import { PageHeading } from '@/components/shared/MemberPage';
import { ResourceState } from '@/components/shared/CatalogForm';
import { SectionCard } from '@/components/shared/StaffPage';
import { FlowbiteForm } from '@/components/shared/FlowbiteForm';
import MemberFields from './front-desk/members/MemberFields';
import InfoField from '@/components/shared/InfoField';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Plans from './Plans';
function ProfileEditor({member,onClose}:{member:Member;onClose:()=>void}){
 const [draft,setDraft]=useState<MemberInput>(toMemberForm(member));const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 const toast=Toast.useToastManager();
 return <FlowbiteForm title="Chỉnh sửa hồ sơ" description="Mã hội viên, thẻ và ngày đăng ký được giữ nguyên." actionLabel="Lưu hồ sơ" busy={busy} error={error} onClose={onClose} onSubmit={async event=>{
  event.preventDefault();if(busy)return;setBusy(true);setError('');try{await memberApi.update(member.member_id,draft);toast.add({title:'Hồ sơ',description:'Đã lưu thông tin hội viên.'});onClose();}catch(cause){setError(cause instanceof Error?cause.message:'Không lưu được hồ sơ.');}finally{setBusy(false);}
 }}><div className="space-y-4 lg:col-span-2"><MemberFields prefix="profile-edit" form={draft} onChange={setDraft}/></div></FlowbiteForm>;
}
export default function Profile(){
 const active=useActiveMember()!;const id=Number(active.id.replace(/^HV/,''));const profile=useResource<Member>('/members/'+id);
 const [params,setParams]=useSearchParams();const tab=params.get('tab')==='plans'?'plans':'info';
 const [editing,setEditing]=useState(false);
 return <div className="space-y-6"><PageHeading title="Hồ sơ hội viên" description="Thông tin cá nhân, mã thẻ và gói đã mua trong DB."/>
  <Tabs value={tab} onValueChange={value=>{const next=new URLSearchParams(params);if(value==='plans')next.set('tab','plans');else next.delete('tab');setParams(next);}}>
   <TabsList><TabsTrigger value="info">Thông tin hội viên</TabsTrigger><TabsTrigger value="plans">Gói dịch vụ của bạn</TabsTrigger></TabsList>
   <TabsContent value="info" className="space-y-6"><ResourceState loading={profile.loading} error={profile.error} onRetry={profile.reload}/>
    {profile.data&&<><SectionCard title="Thông tin cá nhân" action={<Button variant="outline" onClick={()=>setEditing(true)}>Chỉnh sửa</Button>}>
     <div className="grid gap-4 sm:grid-cols-2"><InfoField label="Mã hội viên" value={memberCode(profile.data.member_id)}/><InfoField label="Họ tên" value={profile.data.full_name}/><InfoField label="Số điện thoại" value={profile.data.phone}/><InfoField label="Email" value={profile.data.email}/><InfoField label="CCCD" value={profile.data.national_id}/><InfoField label="Ngày sinh" value={profile.data.dob}/><InfoField label="Hạng hiện tại" value={profile.data.tier_name}/><InfoField label="Ngày đăng ký" value={profile.data.reg_date}/></div>
    </SectionCard><SectionCard title="Thẻ hội viên"><p className="text-sm text-gray-500">Dùng mã này tại cửa kiểm soát của bất kỳ chi nhánh đủ điều kiện.</p><p className="my-3 break-all rounded-lg bg-gray-100 p-4 font-mono text-xl">{profile.data.card_code}</p><Button variant="outline" onClick={()=>{void navigator.clipboard.writeText(profile.data!.card_code);}}>Sao chép mã thẻ</Button></SectionCard></>}
   </TabsContent><TabsContent value="plans"><Plans key={id} embedded/></TabsContent>
  </Tabs>
  {editing&&profile.data&&<ProfileEditor key={id} member={profile.data} onClose={()=>{setEditing(false);profile.reload();}}/>}
 </div>;
}
