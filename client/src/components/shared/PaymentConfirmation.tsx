import { useState } from 'react';
import { invoiceApi, type Invoice, type PaymentMethod } from '@/api/invoices';
import { SavedInvoiceContent } from './SavedInvoiceDetails';
import { FlowbiteForm, FlowbiteField, FlowbiteSelect } from './FlowbiteForm';

export default function PaymentConfirmation({ initial,onClose }: { initial:Invoice; onClose:()=>void }) {
  const [invoice,setInvoice]=useState(initial);
  const [method,setMethod]=useState<PaymentMethod>('Tiền mặt');
  const [cash,setCash]=useState('');
  const [simulation,setSimulation]=useState<'success'|'failure'>('success');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [priceChanged,setPriceChanged]=useState(false);
  const paid=invoice.status==='Đã thanh toán';
  return <FlowbiteForm title={'Hóa đơn #'+invoice.invoice_id} description="Xác nhận thanh toán để cập nhật hóa đơn và tồn kho tại chi nhánh."
    busy={busy} error={error} onClose={onClose} closeLabel="Đóng" disabled={paid}
    actionLabel={paid?'Đã thanh toán':priceChanged?'Đồng ý giá mới và xác nhận đã thanh toán':'Xác nhận đã thanh toán'}
    onSubmit={async event=>{
      event.preventDefault();if(busy||paid)return;setBusy(true);setError('');setMessage('');
      try {
        if(method==='Tiền mặt' && (cash.trim()==='' || !Number.isFinite(Number(cash)) || Number(cash)<0)) { setError('Nhập số tiền nhận hợp lệ.'); return; }
        const response=await invoiceApi.confirmPayment(invoice,method,method==='Tiền mặt'?Number(cash):undefined,method==='Mô phỏng'?simulation:undefined);
        setInvoice(response.invoice);setPriceChanged(response.outcome==='price_changed');
        setMessage(response.outcome==='price_changed'?'Giá đã thay đổi. Kiểm tra tổng tiền mới và xác nhận lại.':
          response.outcome==='failed'?'Thanh toán thất bại hoặc số tiền nhận chưa đủ. Vui lòng thử lại.':
          `Đã ghi nhận thanh toán.${response.tier_upgrade ? ` Hội viên lên hạng ${response.tier_upgrade.new_tier}.` : ''}`);
      } catch(cause){setError(cause instanceof Error?cause.message:'Không xác nhận được thanh toán.');}
      finally{setBusy(false);}
    }}>
    <div className="min-w-0 lg:col-span-2"><SavedInvoiceContent invoice={invoice}/></div>
    {!paid&&<FlowbiteField label="Hình thức thanh toán" id="payment-method" className="lg:col-span-2">
      <FlowbiteSelect id="payment-method" value={method} onChange={e=>setMethod(e.target.value as PaymentMethod)}><option>Tiền mặt</option><option>Chuyển khoản</option><option>Mô phỏng</option></FlowbiteSelect>
    </FlowbiteField>}
    {!paid&&method==='Tiền mặt'&&<FlowbiteField label="Số tiền nhận" id="cash-received"><input id="cash-received" type="number" min="0" step="0.01" value={cash} onChange={e=>setCash(e.target.value)}/></FlowbiteField>}
    {!paid&&method==='Mô phỏng'&&<FlowbiteField label="Kết quả mô phỏng" id="simulation"><FlowbiteSelect id="simulation" value={simulation} onChange={e=>setSimulation(e.target.value as 'success'|'failure')}><option value="success">Thành công</option><option value="failure">Thất bại</option></FlowbiteSelect></FlowbiteField>}
    {message&&<p role="status" className="text-sm lg:col-span-2">{message}</p>}
  </FlowbiteForm>;
}
