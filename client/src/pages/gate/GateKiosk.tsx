import { useEffect, useState } from 'react';
import { memberCode, type Member } from '@/api/members';
import { useResource } from '@/hooks/use-resource';
import { PageHeading } from '@/components/shared/MemberPage';
import { FormInput, SectionCard } from '@/components/shared/StaffPage';
import { BranchSelect, CatalogField, ResourceState } from '@/components/shared/CatalogForm';
import { selectControlClass } from '@/components/ui/form-styles';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { gateApi, type GateContext, type Visit } from '@/api/gate';
import GateScanResult, { type GateScanResultData } from '@/components/shared/GateScanResult';
import type { Options } from '@/api/catalog';
import { useActiveBranch, selectBranch } from '@/data/active-branch';
import VisitTable from '@/components/shared/VisitTable';
import { Link } from 'react-router';

const normalizeSearch = (value: string) => value.trim().toLocaleLowerCase('vi')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

export default function GateKiosk() {
  const members = useResource<Member[]>('/members');
  const branch=useActiveBranch();
  const options=useResource<Options>('/catalog/options');
  const context=useResource<GateContext>('/gate-context?branch_id='+branch);
  const visits=useResource<Visit[]>('/check-ins?branch_id='+branch);
  const [gateChoice,setGateChoice]=useState<{branch:number;gate:number}|null>(null);
  const gateNo=context.data?.gates.find(g=>gateChoice?.branch===branch&&g.gate_no===gateChoice.gate)?.gate_no??context.data?.gates[0]?.gate_no??0;
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<GateScanResultData|null>(null);
  const [cardQuery, setCardQuery] = useState('');
  const [selectedId, setSelectedId] = useState(0);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  useEffect(() => {
    window.addEventListener('fitlife:members-changed', members.reload);
    return () => window.removeEventListener('fitlife:members-changed', members.reload);
  }, [members.reload]);
  const search = normalizeSearch(cardQuery);
  const matches = search ? (members.data ?? []).filter(member =>
    [member.card_code, member.full_name, memberCode(member.member_id)]
      .some(value => normalizeSearch(value).includes(search))) : [];
  const suggestions = matches.slice(0, 10);
  const highlightedMember = suggestions[activeIndex];
  const selectedMember = members.data?.find(member => member.member_id === selectedId);
  const showSuggestions = suggestionsOpen && !!search && !members.loading && !members.error && suggestions.length > 0;
  const chooseMember = (member: Member) => {
    setCardQuery(member.card_code);
    setSelectedId(member.member_id);
    setSuggestionsOpen(false);
    setActiveIndex(-1);
  };
  const scan=async(direction:'in'|'out')=>{
    if(busy)return;
    const cardCode=cardQuery.trim();
    const scannedMember=members.data?.find(member=>member.card_code.toLocaleLowerCase()===cardCode.toLocaleLowerCase());
    const attempt={direction,gate_no:gateNo,card_code:cardCode,member:scannedMember,
      scannedTime:new Date().toLocaleTimeString('vi-VN',{hour12:false})};
    setSuggestionsOpen(false);setActiveIndex(-1);setBusy(true);setResult(null);
    try{
      const visit=await gateApi.scan({branch_id:branch,gate_no:gateNo,card_code:cardQuery.trim(),direction});
      setResult({...attempt,success:true,message:direction==='in'?'Check-in thành công':'Check-out thành công',visit,
        scannedTime:(direction==='in'?visit.check_in_time:visit.check_out_time)?.slice(11,19)??attempt.scannedTime});
      context.reload();visits.reload();members.reload();
    }catch(cause){setResult({...attempt,success:false,message:cause instanceof Error?cause.message:'Không xử lý được lượt quét.'});}
    finally{setBusy(false);}
  };
  return (
    <div className="space-y-6">
      <PageHeading
        title="Cửa kiểm soát"
        description="Quét mã thẻ để kiểm tra quyền vào và ghi nhận lượt ra vào trong DB."
      />
      <fieldset disabled={busy}><BranchSelect branches={options.data?.branches??[]} value={branch} onChange={id=>{selectBranch(id);setResult(null);}}/></fieldset>
      <ResourceState loading={options.loading||context.loading||visits.loading} error={options.error||context.error||visits.error} onRetry={()=>{options.reload();context.reload();visits.reload();}}/>
      {context.data&&<dl aria-label="Thông tin chi nhánh và cửa kiểm soát" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {label:'Chi nhánh',value:context.data.name},
          {label:'Trạng thái',value:<Badge color={context.data.status==='Mở cửa'?'success':'gray'}>{context.data.status}</Badge>},
          {label:'Giờ hoạt động',value:<span className="tabular-nums">{context.data.open_time} - {context.data.close_time}</span>},
          {label:'Đang có mặt',value:<><span className="text-xl">{context.data.present_count}</span><span className="font-normal text-gray-500"> / {context.data.capacity} người</span></>},
          {label:'Giờ máy chủ',value:<time dateTime={context.data.server_time} className="flex flex-wrap gap-x-2 tabular-nums"><span>{context.data.server_time.slice(11)}</span><span className="font-normal text-gray-500">{context.data.server_time.slice(0,10)}</span></time>},
        ].map(info=><div key={info.label} className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4">
          <dt className="text-sm text-gray-500">{info.label}</dt>
          <dd className="mt-3 break-words text-sm font-semibold leading-6 text-gray-900">{info.value}</dd>
        </div>)}
      </dl>}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCard
          title="Quét thẻ hoặc QR"
          description="Cửa gửi mã thẻ, mã cửa và thời điểm quét về hệ thống."
        >
          <CatalogField label="Cửa kiểm soát" id="gate-number"><select id="gate-number" className={selectControlClass} value={gateNo||''} disabled={busy||context.loading} onChange={event=>setGateChoice({branch,gate:Number(event.target.value)})}>
            <option value="">Chọn cửa</option>{context.data?.gates.map(gate=><option key={gate.gate_no} value={gate.gate_no}>Cửa {gate.gate_no}</option>)}
          </select></CatalogField>
          {!context.loading&&!gateNo&&<p className="text-sm text-amber-700">Chi nhánh chưa có cửa. Vào <Link className="underline" to="/admin/catalog?tab=branches">Chi nhánh → Chi tiết / Sửa</Link> để thêm cửa.</p>}
          <div className="space-y-2">
            <FormInput
              id="gate-code" label="Mã thẻ/QR" placeholder="Nhập mã thẻ hoặc tên hội viên"
              className="rounded-lg border border-gray-300 bg-white placeholder:text-gray-400 focus:border-gray-500 focus:ring-gray-200"
              disabled={busy} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={showSuggestions}
              aria-controls={showSuggestions ? 'gate-card-suggestions' : undefined}
              aria-activedescendant={showSuggestions && highlightedMember ? 'gate-card-option-' + highlightedMember.member_id : undefined}
              aria-describedby="gate-card-status" value={cardQuery}
              onFocus={() => { if (!selectedMember) setSuggestionsOpen(true); }}
              onBlur={() => setSuggestionsOpen(false)}
              onChange={event => {
                setCardQuery(event.target.value); setSelectedId(0); setActiveIndex(-1); setSuggestionsOpen(true);
              }}
              onKeyDown={event => {
                if (event.key === 'Escape') { setSuggestionsOpen(false); setActiveIndex(-1); return; }
                if (!suggestions.length || members.loading || members.error) return;
                if (event.key === 'ArrowDown') {
                  event.preventDefault(); setSuggestionsOpen(true);
                  setActiveIndex(index => (index + 1) % suggestions.length);
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault(); setSuggestionsOpen(true);
                  setActiveIndex(index => (index <= 0 ? suggestions.length : index) - 1);
                } else if (event.key === 'Enter' && suggestionsOpen && (highlightedMember || suggestions.length === 1)) {
                  event.preventDefault(); chooseMember(highlightedMember ?? suggestions[0]);
                }
              }}
            />
            {showSuggestions && <ul id="gate-card-suggestions" role="listbox" aria-label="Gợi ý mã thẻ hội viên"
              className="max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-sm">
              {suggestions.map((member, index) => <li key={member.member_id} id={'gate-card-option-' + member.member_id}
                role="option" aria-selected={activeIndex === index}>
                <button type="button" tabIndex={-1}
                  className={'flex w-full flex-col gap-1 px-4 py-3 text-left text-sm hover:bg-gray-100 ' + (activeIndex === index ? 'bg-gray-100' : '')}
                  onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => chooseMember(member)}>
                  <span className="font-medium">{member.card_code}</span>
                  <span className="text-gray-500">{memberCode(member.member_id)} - {member.full_name}</span>
                </button>
              </li>)}
            </ul>}
            <p id="gate-card-status" role="status" className="text-sm text-gray-500">
              {members.loading ? 'Đang tải danh sách mã thẻ…' : members.error ? 'Chưa tải được mã thẻ hội viên.'
                : selectedMember ? `Đã chọn: ${selectedMember.card_code} - ${selectedMember.full_name}`
                : !search ? 'Nhập mã thẻ hoặc tên để tìm và chọn hội viên.'
                : !matches.length ? 'Không tìm thấy mã thẻ hoặc hội viên phù hợp.'
                : matches.length > 10 ? `Tìm thấy ${matches.length} kết quả, đang hiển thị 10. Nhập cụ thể hơn để tìm đúng hội viên.`
                : 'Chọn một gợi ý, hoặc dùng phím lên/xuống và Enter.'}
            </p>
            {members.error && <Button type="button" variant="outline" size="sm" onClick={members.reload}>Thử tải lại mã thẻ</Button>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy||!gateNo||!cardQuery.trim()||context.loading} onClick={()=>{void scan('in');}}>{busy?'Đang xử lý…':'Quét vào'}</Button>
            <Button variant="outline" disabled={busy||!gateNo||!cardQuery.trim()||context.loading} onClick={()=>{void scan('out');}}>
              Quét ra
            </Button>
          </div>
          <p className="text-sm text-gray-500">Qua cổng không trừ lượt Spa hoặc buổi PT. Lượt bị từ chối không được lưu thành check-in.</p>
        </SectionCard>
        <GateScanResult result={result} busy={busy}/>
      </div>

      <SectionCard title="Lượt gần đây" description="Tối đa 200 lượt gần nhất tại chi nhánh đang chọn.">
        <VisitTable visits={visits.data??[]}/>
      </SectionCard>
    </div>
  );
}
