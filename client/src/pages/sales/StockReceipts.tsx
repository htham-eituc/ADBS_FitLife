import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Receipt, Options } from '@/api/catalog';
import type { Product } from '@/api/products';
import { useResource } from '@/hooks/use-resource';
import { usePaginatedResource } from '@/hooks/use-paginated-resource';
import CardFooter from '@/components/shared/data-table/card-footer';
import { useActiveBranch, selectBranch } from '@/data/active-branch';
import { money } from '@/data/member';
import { BranchSelect, ResourceState } from '@/components/shared/CatalogForm';
import { PageHeading, InfoTable, InfoCell } from '@/components/shared/MemberPage';
import { SectionCard } from '@/components/shared/StaffPage';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import StockReceiptEditor from './StockReceiptEditor';

function receiptTotal(receipt: Receipt) {
  return receipt.lines.reduce((sum, line) => sum + line.quantity * line.import_price, 0);
}

export default function StockReceipts() {
  const branch = useActiveBranch();
  const [params, setParams] = useSearchParams();
  const options = useResource<Options>('/catalog/options');
  const products = useResource<Product[]>('/products');
  const receipts = usePaginatedResource<Receipt>('/stock-receipts?branch_id=' + branch);
  const [editorOpen, setEditorOpen] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<Receipt | null>(null);

  const productId = Number(params.get('product_id'));
  const presetProductId = Number.isInteger(productId) && productId > 0 && productId <= 2147483647 ? productId : 0;
  const loading = options.loading || receipts.loading || products.loading;
  const error = options.error || receipts.error || products.error;

  function reload() {
    options.reload();
    receipts.reload();
    products.reload();
  }

  function closeEditor() {
    setEditorOpen(false);
    if (params.has('product_id')) {
      const next = new URLSearchParams(params);
      next.delete('product_id');
      setParams(next, { replace: true });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Nhập hàng"
        description="Quản lý phiếu nhập hàng theo chi nhánh."
        action={
          <Button disabled={!options.data || !products.data} onClick={() => setEditorOpen(true)}>
            Lập phiếu nhập
          </Button>
        }
      />
      <BranchSelect branches={options.data?.branches ?? []} value={branch} onChange={selectBranch} />
      <ResourceState loading={loading} error={error} onRetry={reload} />

      <SectionCard title="Phiếu nhập đã xác nhận">
        <InfoTable headers={['Mã phiếu', 'Chi nhánh', 'Ngày nhập', 'Người lập', 'Số dòng', 'Giá trị', 'Thao tác']}>
          {(receipts.data?.items ?? []).map(receipt => (
            <tr key={receipt.receipt_id} data-receipt-id={receipt.receipt_id}>
              <InfoCell>{receipt.receipt_id}</InfoCell>
              <InfoCell>{receipt.branch_name}</InfoCell>
              <InfoCell>{new Date(receipt.received_at).toLocaleString('vi-VN')}</InfoCell>
              <InfoCell>{receipt.staff_name}</InfoCell>
              <InfoCell>{receipt.lines.length}</InfoCell>
              <InfoCell>{money(receiptTotal(receipt))}</InfoCell>
              <InfoCell>
                <Button size="sm" variant="outline" onClick={() => setViewingReceipt(receipt)}>Xem</Button>
              </InfoCell>
            </tr>
          ))}
        </InfoTable>
        {receipts.data && <CardFooter currentPage={receipts.page} totalPages={receipts.totalPages} onPageChange={receipts.setPage} />}
      </SectionCard>

      {(editorOpen || presetProductId > 0) && options.data && products.data && (
        <StockReceiptEditor
          options={options.data}
          products={products.data}
          preset={presetProductId}
          onClose={closeEditor}
        />
      )}

      <Dialog open={!!viewingReceipt} onOpenChange={open => { if (!open) setViewingReceipt(null); }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Phiếu nhập #{viewingReceipt?.receipt_id}</DialogTitle>
            <DialogDescription>{viewingReceipt?.branch_name} — {viewingReceipt?.staff_name}</DialogDescription>
          </DialogHeader>
          <InfoTable headers={['Mã sản phẩm', 'Sản phẩm', 'Số lượng', 'Giá nhập', 'Thành tiền']}>
            {viewingReceipt?.lines.map(line => (
              <tr key={line.line_no}>
                <InfoCell>{line.product_id}</InfoCell>
                <InfoCell>{line.product_name}</InfoCell>
                <InfoCell>{line.quantity}</InfoCell>
                <InfoCell>{money(line.import_price)}</InfoCell>
                <InfoCell>{money(line.quantity * line.import_price)}</InfoCell>
              </tr>
            ))}
          </InfoTable>
          <p className="text-xs text-black/60">Phiếu đã cộng kho. Điều chỉnh số lượng thực tế tại màn hình Tồn kho.</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
