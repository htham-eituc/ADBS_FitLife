import { useState } from 'react';
import { useNavigate } from 'react-router';
import { catalogApi, type InventoryRow, type Options } from '@/api/catalog';
import { useResource } from '@/hooks/use-resource';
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
  const [quantity, setQuantity] = useState(item.quantity);

  async function save() {
    await catalogApi.adjust(item.branch_id, item.product_id, {
      quantity,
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
          <Input id="inventory-quantity" type="number" min={0} max={2147483647}
            step={1} required value={quantity} onChange={event => setQuantity(Number(event.target.value))} />
        </CatalogField>
      <p className="text-xs text-black/60">Nhập thêm hàng bằng phiếu nhập. Điều chỉnh dùng để cập nhật số lượng thực tế sau kiểm kê.</p>
    </CatalogForm>
  );
}

export default function Inventory() {
  const branch = useActiveBranch();
  const navigate = useNavigate();
  const options = useResource<Options>('/catalog/options');
  const resource = useResource<InventoryRow[]>('/inventory?branch_id=' + branch);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<InventoryRow | null>(null);
  const rows = (resource.data ?? []).filter(product =>
    (product.name + ' ' + product.category).toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'))
  );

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
      </SectionCard>
      {editor && <AdjustmentEditor item={editor} onClose={() => setEditor(null)} />}
    </div>
  );
}
