import { useState } from 'react';
import { useNavigate } from 'react-router';
import { catalogApi, type InventoryRow, type Options } from '@/api/catalog';
import { useResource } from '@/hooks/use-resource';
import { usePaginatedResource } from '@/hooks/use-paginated-resource';
import CardFooter from '@/components/shared/data-table/card-footer';
import { useActiveBranch, selectBranch } from '@/data/active-branch';
import { BranchSelect, CatalogForm, CatalogField, ResourceState } from '@/components/shared/CatalogForm';
import { PageHeading, InfoTable, InfoCell } from '@/components/shared/MemberPage';
import { SectionCard, StatusBadge } from '@/components/shared/StaffPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function AdjustmentEditor({ item, onClose }: {
  item: InventoryRow;
  onClose: () => void;
}) {
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [quantityError, setQuantityError] = useState('');

  async function save() {
    const value = quantity.trim();
    if (!value) {
      setQuantityError('Vui lòng nhập số lượng thực tế sau kiểm kê.');
      return;
    }
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > 2147483647) {
      setQuantityError('Số lượng phải là số nguyên từ 0 đến 2.147.483.647.');
      return;
    }
    setQuantityError('');
    await catalogApi.adjust(item.branch_id, item.product_id, {
      quantity: Number(value),
      expected_quantity: item.quantity,
    });
    onClose();
  }

  return (
    <CatalogForm
      actionLabel="Lưu điều chỉnh"
      title="Điều chỉnh tồn kho"
      description={item.name + ' — số lượng hiện tại: ' + item.quantity}
      onClose={onClose}
      onSave={save}
    >
        <CatalogField label="Số lượng thực tế sau kiểm kê" id="inventory-quantity">
          <Input id="inventory-quantity" type="text" inputMode="numeric" aria-required="true"
            placeholder="Nhập số lượng thực tế" aria-invalid={!!quantityError}
            aria-describedby={quantityError ? 'inventory-quantity-error' : undefined}
            value={quantity} onChange={event => { setQuantity(event.target.value); setQuantityError(''); }} />
          {quantityError && <p id="inventory-quantity-error" role="alert" className="text-sm text-red-600">{quantityError}</p>}
        </CatalogField>
      <p className="text-xs text-black/60">Nhập thêm hàng bằng phiếu nhập. Điều chỉnh dùng để cập nhật số lượng thực tế sau kiểm kê.</p>
    </CatalogForm>
  );
}

export default function Inventory() {
  const branch = useActiveBranch();
  const navigate = useNavigate();
  const options = useResource<Options>('/catalog/options');
  const [query, setQuery] = useState('');
  const resource = usePaginatedResource<InventoryRow>('/inventory?branch_id=' + branch + '&search=' + encodeURIComponent(query));
  const [editor, setEditor] = useState<InventoryRow | null>(null);
  const rows = resource.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeading title="Tồn kho" description="Theo dõi số lượng sản phẩm theo từng chi nhánh."
        action={<Button onClick={() => navigate('/sales/stock-receipts')}>Nhập hàng</Button>} />
      <BranchSelect branches={options.data?.branches ?? []} value={branch} onChange={selectBranch} />
      <ResourceState loading={resource.loading || options.loading} error={resource.error || options.error}
        onRetry={() => { resource.reload(); options.reload(); }} />
      <SectionCard title="Sản phẩm tại chi nhánh" description={options.data?.branches.find(item => item.branch_id === branch)?.name}>
        <Input aria-label="Tìm sản phẩm tồn kho" placeholder="Tìm tên hoặc loại sản phẩm"
          value={query} onChange={event => setQuery(event.target.value)} className="mb-4" />
        <InfoTable headers={['Mã', 'Sản phẩm', 'Loại', 'Số lượng', 'Tồn kho', 'Trạng thái bán', 'Thao tác']}>
          {rows.map(item => (
            <tr key={item.product_id} data-stock-product={item.product_id}>
              <InfoCell>{item.product_id}</InfoCell><InfoCell>{item.name}</InfoCell>
              <InfoCell>{item.category}</InfoCell><InfoCell>{item.quantity}</InfoCell>
              <InfoCell><StatusBadge status={item.quantity === 0 ? 'Hết hàng' : 'Còn hàng'} /></InfoCell>
              <InfoCell><StatusBadge status={item.status} /></InfoCell>
              <InfoCell><div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => navigate('/sales/stock-receipts?product_id=' + item.product_id)}>Nhập hàng</Button>
                <Button size="sm" variant="outline" disabled={!item.has_stock} onClick={() => setEditor(item)}>Điều chỉnh</Button>
              </div></InfoCell>
            </tr>
          ))}
        </InfoTable>
        {resource.data && <CardFooter currentPage={resource.page} totalPages={resource.totalPages} onPageChange={resource.setPage} />}
      </SectionCard>
      {editor && <AdjustmentEditor item={editor} onClose={() => setEditor(null)} />}
    </div>
  );
}
