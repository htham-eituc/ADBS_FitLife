import { PageHeading } from '@/components/shared/MemberPage';
import ProductsPanel from './catalog/ProductsPanel';

export default function Catalog() {
  return (
    <div className="space-y-6">
      <PageHeading
        title="Danh mục sản phẩm"
        description="Quản lý sản phẩm, loại hàng, giá bán và hình ảnh."
      />
      <ProductsPanel />
    </div>
  );
}
