import { useState, type FormEvent } from 'react';
import { catalogApi, effectiveStaff, type Options, type ReceiptInput } from '@/api/catalog';
import type { Product } from '@/api/products';
import { selectBranch, useActiveBranch } from '@/data/active-branch';
import { money } from '@/data/member';
import { FlowbiteForm, FlowbiteField, FlowbiteInput, FlowbiteSelect, FlowbiteButton } from '@/components/shared/FlowbiteForm';

export default function StockReceiptEditor({ options, products, preset, onClose }: {
  options: Options;
  products: Product[];
  preset: number;
  onClose: () => void;
}) {
  const branch = useActiveBranch();
  const [staff, setStaff] = useState(0);
  const [product, setProduct] = useState(preset);
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('');
  const [lines, setLines] = useState<ReceiptInput['lines']>([]);
  const [lineError, setLineError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const eligibleStaff = options.staff.filter(item => item.branch_id === branch);
  const total = lines.reduce((sum, line) => sum + line.quantity * line.import_price, 0);

  function addLine() {
    const amount = Number(quantity);
    const cost = Number(price);
    if (!products.some(item => item.product_id === product) || !Number.isInteger(amount) || amount < 1 || amount > 2147483647 || !Number.isFinite(cost) || cost <= 0) {
      setLineError('Chọn sản phẩm, số lượng nguyên dương và giá nhập hợp lệ.');
      return;
    }
    if (lines.some(line => line.product_id === product)) {
      setLineError('Sản phẩm đã có trong phiếu. Bạn có thể sửa số lượng ở bảng bên dưới.');
      return;
    }
    setLines([...lines, { product_id: product, quantity: amount, import_price: cost }]);
    setLineError('');
    setProduct(0);
    setQuantity('1');
    setPrice('');
  }

  function updateLine(productId: number, changes: Partial<ReceiptInput['lines'][number]>) {
    setLines(current => current.map(line => line.product_id === productId ? { ...line, ...changes } : line));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !lines.length) return;
    setBusy(true);
    setError('');
    try {
      await catalogApi.receipt({ branch_id: branch, staff_id: effectiveStaff(options, branch, staff), lines });
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lưu được phiếu nhập.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <FlowbiteForm title="Lập phiếu nhập hàng" description="Chọn chi nhánh và thêm các sản phẩm cần nhập."
      busy={busy} error={error} disabled={!lines.length} actionLabel="Xác nhận nhập kho" onClose={onClose} onSubmit={submit}>
      <FlowbiteField label="Chi nhánh" id="receipt-branch">
        <FlowbiteSelect id="receipt-branch" required value={branch} onChange={event => { selectBranch(Number(event.target.value)); setStaff(0); }}>
          <option value="">Chọn chi nhánh</option>
          {options.branches.map(item => <option key={item.branch_id} value={item.branch_id}>{item.name}</option>)}
        </FlowbiteSelect>
      </FlowbiteField>
      <FlowbiteField label="Nhân viên thực hiện" id="catalog-staff">
        <FlowbiteSelect id="catalog-staff" required value={effectiveStaff(options, branch, staff) || ''} onChange={event => setStaff(Number(event.target.value))}>
          <option value="">Chọn nhân viên</option>
          {eligibleStaff.map(item => <option key={item.staff_id} value={item.staff_id}>{item.full_name} — {item.position}</option>)}
        </FlowbiteSelect>
      </FlowbiteField>
      <FlowbiteField label="Mã sản phẩm" id="receipt-product-code">
        <FlowbiteInput id="receipt-product-code" readOnly value={product || ''} placeholder="Chọn sản phẩm" />
      </FlowbiteField>
      <FlowbiteField label="Sản phẩm" id="receipt-product">
        <FlowbiteSelect id="receipt-product" value={product} onChange={event => setProduct(Number(event.target.value))}>
          <option value={0}>Chọn sản phẩm</option>
          {products.map(item => <option key={item.product_id} value={item.product_id}>{item.name}</option>)}
        </FlowbiteSelect>
      </FlowbiteField>
      <FlowbiteField label="Số lượng nhập" id="receipt-quantity">
        <FlowbiteInput id="receipt-quantity" type="number" min={1} max={2147483647} step={1} value={quantity} onChange={event => setQuantity(event.target.value)} />
      </FlowbiteField>
      <FlowbiteField label="Đơn giá nhập (VNĐ)" id="receipt-price">
        <FlowbiteInput id="receipt-price" type="number" min="0.01" step="0.01" placeholder="Nhập đơn giá" value={price} onChange={event => setPrice(event.target.value)} />
      </FlowbiteField>
      <div className="lg:col-span-2">
        <FlowbiteButton variant="secondary" onClick={addLine}>Thêm vào phiếu</FlowbiteButton>
        {lineError && <p role="alert" className="mt-2 text-sm text-red-600">{lineError}</p>}
      </div>
      <div className="min-w-0 lg:col-span-2">
        {lines.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left">
              <thead className="bg-gray-100">
                <tr>{['Mã sản phẩm', 'Sản phẩm', 'Số lượng', 'Đơn giá nhập', ''].map((heading, index) => <th key={index} scope="col" className="p-4 text-xs font-medium uppercase text-gray-500">{heading || <span className="sr-only">Thao tác</span>}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {lines.map(line => (
                  <tr key={line.product_id}>
                    <td className="p-4 text-sm text-gray-900">{line.product_id}</td>
                    <td className="p-4 text-sm font-medium text-gray-900">{products.find(item => item.product_id === line.product_id)?.name}</td>
                    <td className="p-4"><FlowbiteInput aria-label="Số lượng dòng nhập" className="min-w-20" type="number" required min={1} max={2147483647} step={1}
                      value={line.quantity} onChange={event => updateLine(line.product_id, { quantity: Number(event.target.value) })} /></td>
                    <td className="p-4"><FlowbiteInput aria-label="Giá dòng nhập" className="min-w-28" type="number" required min="0.01" step="0.01"
                      value={line.import_price} onChange={event => updateLine(line.product_id, { import_price: Number(event.target.value) })} /></td>
                    <td className="p-4"><button type="button" className="whitespace-nowrap text-sm font-medium text-red-600 hover:underline" onClick={() => setLines(current => current.filter(item => item.product_id !== line.product_id))}>Bỏ dòng</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-gray-500">Chưa có sản phẩm trong phiếu.</p>}
        <p className="mt-4 text-base font-semibold text-gray-900">Tổng tiền nhập: {money(total)}</p>
      </div>
    </FlowbiteForm>
  );
}
