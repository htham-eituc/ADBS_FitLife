import { Toast } from "@base-ui/react/toast";
import { selectControlClass } from '@/components/ui/form-styles';
import { useEffect, useState } from "react";
import { PRODUCT_CATEGORIES, productApi, type Product, type ProductInput } from "@/api/products";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { InfoCell, InfoTable } from "@/components/shared/MemberPage";
import { SectionCard, StatusBadge } from "@/components/shared/StaffPage";
import { money } from "@/data/member";
import ProductEditor from "./ProductEditor";

function ProductImage({ source }: { source: string | null }) {
  const [failed, setFailed] = useState(false);
  if (source && !failed) {
    return <img src={source} alt="" className="size-14 rounded-lg object-contain" onError={() => setFailed(true)} />;
  }
  return <span className="flex size-14 items-center justify-center rounded-lg bg-[#F0F0F0] text-xs text-black/50">Chưa có ảnh</span>;
}

export default function ProductsPanel() {
  const [rows, setRows] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [editor, setEditor] = useState<{ product: Product | null } | null>(null);
  const [stoppingProduct, setStoppingProduct] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const toast = Toast.useToastManager();
  const notify = (description: string) => { toast.add({ title: "Thành công", description }); };
  useEffect(() => {
    const controller = new AbortController();
    productApi.list(controller.signal).then((products) => {
      if (!controller.signal.aborted) { setRows(products); setLoadError(""); }
    }).catch((cause) => {
      if (!controller.signal.aborted) setLoadError(cause instanceof Error ? cause.message : "Không tải được sản phẩm.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);
  const reload = () => { setLoading(true); setLoadError(""); setRevision((current) => current + 1); };
  useEffect(() => {
    const refresh = () => {
      setLoading(true);
      setLoadError("");
      setRevision(current => current + 1);
    };
    window.addEventListener("fitlife:products-changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("fitlife:products-changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const save = async (input: ProductInput) => {
    if (!editor) return;
    const product = editor.product ? await productApi.update(editor.product.product_id, input) : await productApi.create(input);
    setRows((current) => [product, ...current.filter((row) => row.product_id !== product.product_id)].sort((a, b) => b.product_id - a.product_id));
    setStatus(current => current && current !== product.status ? "" : current);
    notify("Đã lưu sản phẩm " + product.name + ". Nhập hàng tại màn hình Nhập hàng.");
    setEditor(null);
  };
  const confirmStopSelling = async () => {
    if (!stoppingProduct || busy) return;
    setBusy(true);
    setActionError("");
    try {
      const product = stoppingProduct;
      const updated = await productApi.update(product.product_id, {
        name: product.name,
        category: product.category,
        price: product.price,
        image_url: product.image_url,
        status: "Ngừng bán",
      });
      setRows(current => current.map(row => row.product_id === updated.product_id ? updated : row));
      setStatus(current => current === "Đang bán" ? "" : current);
      notify("Đã chuyển " + product.name + " sang Ngừng bán. Sản phẩm vẫn được giữ trong danh mục quản lý và đã ẩn khỏi cửa hàng.");
      setStoppingProduct(null);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Không thể ngừng bán sản phẩm.");
    } finally {
      setBusy(false);
    }
  };
  const openStopSelling = (product: Product) => {
    setActionError("");
    setStoppingProduct(product);
  };
  const search = query.trim().toLocaleLowerCase("vi");
  const categories = [...new Set([...PRODUCT_CATEGORIES, ...rows.map((product) => product.category)])];
  const visible = rows.filter((product) => (!status || product.status === status) && (!category || product.category === category) && [String(product.product_id), product.name, product.category].some((value) => value.toLocaleLowerCase("vi").includes(search)));
  return (
    <div className="space-y-4">
      <SectionCard
        title="Sản phẩm"
        description="Quản lý khăn, đồ uống, đồ ăn và phụ kiện."
        action={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={loading} onClick={reload}>Tải lại</Button>
            <Button size="sm" disabled={loading} onClick={() => setEditor({ product: null })}>Thêm sản phẩm</Button>
          </div>
        }
      >
        <div className="mb-4 flex flex-col gap-2">
          <label htmlFor="catalog-product-search" className="block text-sm font-medium leading-5">Tìm sản phẩm</label>
          <Input id="catalog-product-search" className="rounded-lg border-gray-300 bg-white focus:border-gray-500 focus:ring-gray-200" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Tên, loại hoặc mã sản phẩm" />
        </div>
        <div className="mb-4 flex flex-col gap-2">
          <label htmlFor="catalog-product-category" className="block text-sm font-medium leading-5">Loại sản phẩm</label>
          <select id="catalog-product-category" value={category} onChange={(event) => setCategory(event.target.value)}
            className={selectControlClass}>
            <option value="">Tất cả loại</option>
            {categories.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div className="mb-4 flex flex-col gap-2">
          <label htmlFor="catalog-product-status" className="block text-sm font-medium leading-5">Trạng thái</label>
          <select id="catalog-product-status" value={status} onChange={event => setStatus(event.target.value)} className={selectControlClass}>
            <option value="">Tất cả trạng thái</option><option value="Đang bán">Đang bán</option><option value="Ngừng bán">Ngừng bán</option>
          </select>
        </div>
        {loading ? (
          <p role="status" className="py-6 text-sm text-black/60">Đang tải sản phẩm…</p>
        ) : loadError ? (
          <p role="alert" className="py-6 text-sm text-red-600">{loadError}</p>
        ) : visible.length === 0 ? (
          <p className="py-6 text-sm text-black/60">
            {rows.length ? "Không tìm thấy sản phẩm phù hợp." : "Chưa có sản phẩm. Bấm Thêm sản phẩm để tạo mới."}
          </p>
        ) : (
          <InfoTable headers={["Ảnh", "Mã", "Tên", "Loại", "Giá", "Trạng thái", "Thao tác"]}>
            {visible.map((product) => (
              <tr key={product.product_id} data-product-id={product.product_id}>
                <InfoCell><ProductImage key={product.image_url} source={product.image_url} /></InfoCell>
                <InfoCell>{product.product_id}</InfoCell>
                <InfoCell>{product.name}</InfoCell>
                <InfoCell>{product.category}</InfoCell>
                <InfoCell>{money(product.price)}</InfoCell>
                <InfoCell><StatusBadge status={product.status} /></InfoCell>
                <InfoCell>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditor({ product })}>Chỉnh sửa</Button>
                    <Button size="sm" variant="outline" disabled={product.status === "Ngừng bán"}
                      onClick={() => openStopSelling(product)}>{product.status === "Ngừng bán" ? "Đã ngừng bán" : "Ngừng bán"}</Button>
                  </div>
                </InfoCell>
              </tr>
            ))}
          </InfoTable>
        )}
      </SectionCard>
      {editor && (
        <ProductEditor key={editor.product?.product_id ?? "new"}
          product={editor.product} onClose={() => setEditor(null)} onSave={save} />
      )}
      <Dialog open={!!stoppingProduct} onOpenChange={open => { if (!open && !busy) setStoppingProduct(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ngừng bán sản phẩm?</DialogTitle>
            <DialogDescription>
              {stoppingProduct?.name}. Sản phẩm sẽ ẩn khỏi cửa hàng. Tồn kho và giao dịch đã phát sinh vẫn được giữ lại.
            </DialogDescription>
          </DialogHeader>
          {actionError && <p role="alert" className="text-sm text-red-600">{actionError}</p>}
          <div className="flex justify-end gap-3">
            <Button variant="outline" disabled={busy} onClick={() => setStoppingProduct(null)}>Hủy</Button>
            <Button disabled={busy} onClick={confirmStopSelling}>
              {busy ? "Đang xử lý…" : "Xác nhận ngừng bán"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
