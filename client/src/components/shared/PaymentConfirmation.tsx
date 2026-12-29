import { Toast } from "@base-ui/react/toast";
import { useState } from 'react';
import { invoiceApi, type Invoice, type PaymentMethod } from '@/api/invoices';
import { SavedInvoiceContent } from './SavedInvoiceDetails';
import { FlowbiteForm, FlowbiteField, FlowbiteSelect } from './FlowbiteForm';

export default function PaymentConfirmation({ initial,onClose }: { initial:Invoice; onClose:()=>void }) {
  const toast = Toast.useToastManager();
  const [invoice,setInvoice]=useState(initial);
  const [method,setMethod]=useState<PaymentMethod>('Tiền mặt');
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
        const response=await invoiceApi.confirmPayment(invoice,method);
        setInvoice(response.invoice);setPriceChanged(response.outcome==='price_changed');
        if(response.outcome==='price_changed') {
          setMessage('Giá đã thay đổi. Kiểm tra tổng tiền mới và xác nhận lại.');
        } else if(response.outcome==='failed') {
          setError('Thanh toán chưa thành công. Kiểm tra số tiền đã nhận và thử lại.');
        } else {
          toast.add({ title: 'Thanh toán', description: response.outcome==='already_paid'
            ? 'Hóa đơn này đã được thanh toán trước đó.'
            : 'Đã ghi nhận thanh toán và trừ tồn tại chi nhánh. Có thể giao hàng cho hội viên.' });
        }
      } catch(cause){setError(cause instanceof Error?cause.message:'Không xác nhận được thanh toán.');}
      finally{setBusy(false);}
    }}>
    <div className="min-w-0 lg:col-span-2"><SavedInvoiceContent invoice={invoice}/></div>
    {!paid&&<FlowbiteField label="Hình thức thanh toán" id="payment-method" className="lg:col-span-2">
      <FlowbiteSelect id="payment-method" value={method} onChange={e=>setMethod(e.target.value as PaymentMethod)}><option>Tiền mặt</option><option>Chuyển khoản</option></FlowbiteSelect>
    </FlowbiteField>}
    {message&&<p role="status" className="text-sm lg:col-span-2">{message}</p>}
  </FlowbiteForm>;
}
