import { useActiveMember } from '@/data/member-characters';
import { useResource } from '@/hooks/use-resource';
import type { Visit } from '@/api/gate';
import VisitTable from './VisitTable';
import { ResourceState } from './CatalogForm';
import { Button } from '@/components/ui/button';
export default function MemberVisitHistory(){
 const member=useActiveMember()!;const id=Number(member.id.replace(/^HV/,''));
 const visits=useResource<Visit[]>('/check-ins?member_id='+id);
 return <div className="space-y-4"><Button variant="outline" onClick={visits.reload}>Tải lại lịch sử</Button><ResourceState loading={visits.loading} error={visits.error} onRetry={visits.reload}/><VisitTable visits={visits.data??[]}/></div>;
}
