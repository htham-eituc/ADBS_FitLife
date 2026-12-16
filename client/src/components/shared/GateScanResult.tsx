import { memberCode, type Member } from '@/api/members';
import type { Visit } from '@/api/gate';
import { CheckIcon } from '@/icons/check';
import { XIcon } from '@/icons/x';
import { UserIcon } from '@/icons/user';

export type GateScanResultData = {
  success: boolean;
  direction: 'in' | 'out';
  message: string;
  gate_no: number;
  card_code: string;
  scannedTime: string;
  member?: Pick<Member, 'member_id' | 'full_name' | 'card_code'>;
  visit?: Visit;
};

export default function GateScanResult({ result, busy }: { result: GateScanResultData | null; busy: boolean }) {
  const identity = result?.visit ?? result?.member;
  const title = busy ? 'Đang kiểm tra thẻ'
    : result ? `${result.direction === 'in' ? 'Check-in' : 'Check-out'} ${result.success ? 'thành công' : 'không thành công'}`
    : 'Chưa có kết quả quét';
  const description = busy ? 'Vui lòng chờ trong giây lát.'
    : result?.success ? result.direction === 'in' ? 'Hội viên được phép vào chi nhánh' : 'Đã ghi nhận hội viên ra khỏi chi nhánh'
    : result?.message ?? 'Chọn cửa, nhập mã thẻ rồi bấm Quét vào hoặc Quét ra.';
  const color = busy || !result ? 'bg-gray-50 text-gray-700'
    : result.success ? 'bg-[#ECFDF3] text-[#067647]' : 'bg-red-50 text-red-700';

  return <section aria-labelledby="gate-result-title" className="self-start rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
    <h2 id="gate-result-title" className="mb-4 text-base font-semibold text-gray-900">Kết quả quét</h2>
    <div role={result && !result.success ? 'alert' : 'status'} aria-busy={busy}
      className={'flex min-h-36 flex-col items-center justify-center rounded-xl px-4 py-5 text-center ' + color}>
      <span aria-hidden="true" className={'mb-3 flex size-12 items-center justify-center rounded-full ' +
        (busy || !result ? 'bg-gray-100' : result.success ? 'bg-[#DCFCE7]' : 'bg-red-100')}>
        {busy ? <span className="size-5 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600 motion-reduce:animate-none"/>
          : result?.success ? <CheckIcon className="size-6" style={{color:'inherit'}}/>
          : result ? <XIcon className="size-5" style={{color:'inherit'}}/>
          : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-6"><path d="M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4M8 12h8"/></svg>}
      </span>
      <p className="text-base font-semibold">{title}</p>
      <p className="mt-1.5 max-w-sm text-sm leading-5 text-gray-500">{description}</p>
    </div>
    {result && <>
      <div className="flex items-center gap-3 border-b border-gray-200 py-4">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-700"><UserIcon className="size-5"/></span>
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-gray-900">{identity?.full_name ?? 'Không xác định hội viên'}</p>
          <p className="mt-0.5 break-all text-xs text-gray-500" title={'Mã thẻ: ' + result.card_code}>
            {identity ? memberCode(identity.member_id) : result.card_code}
          </p>
        </div>
      </div>
      <dl className="mt-3 space-y-3 text-sm">
        <div className="flex items-start justify-between gap-4"><dt className="text-gray-500">Thời điểm quét</dt>
          <dd className="text-right font-medium tabular-nums text-gray-900" title={result.success ? 'Thời gian ghi nhận từ máy chủ' : 'Thời điểm gửi yêu cầu từ trình duyệt'}>{result.scannedTime}</dd>
        </div>
        <div className="flex items-start justify-between gap-4"><dt className="text-gray-500">Cửa kiểm soát</dt><dd className="text-right font-medium text-gray-900">Cửa {result.gate_no}</dd></div>
      </dl>
    </>}
  </section>;
}
