import { FlowbiteForm, FlowbiteField, FlowbiteInput, FlowbiteSelect, FlowbiteButton } from '@/components/shared/FlowbiteForm';
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PRODUCT_CATEGORIES, productApi, type Product, type ProductInput, type ProductStatus } from "@/api/products";

export default function ProductEditor({ product, onClose, onSave }: {
  product: Product | null;
  onClose: () => void;
  onSave: (input: ProductInput) => Promise<void>;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "Đang bán");
  const [image, setImage] = useState(product?.image_url ?? "");
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (!name.trim() || !category.trim()) { setError("Tên và loại sản phẩm không được để trống."); return; }
    setBusy(true);
    try {
      let savedImage = image.trim() || null;
      if (file) {
        savedImage = (await productApi.uploadImage(file)).image_url;
        setImage(savedImage);
        setFile(null);
        setPreviewUrl(null);
      }
      await onSave({
        name: name.trim(),
        category: category.trim(),
        price: Number(price),
        status,
        image_url: savedImage,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không lưu được sản phẩm.");
    } finally {
      setBusy(false);
    }
  };
  const chooseFile = (selected: File | undefined) => {
    if (!selected) return;
    setError("");
    if (selected.size > 5 * 1024 * 1024) { setError("Ảnh tối đa 5 MB."); return; }
    if (selected.type && !["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
      setError("Chọn ảnh JPG, PNG hoặc WebP."); return;
    }
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };
  const clearImage = () => {
    setFile(null);
    setPreviewUrl(null);
    setImage("");
    setError("");
  };
  const categories = [...new Set([...PRODUCT_CATEGORIES, category].filter(Boolean))];
  const preview = previewUrl || image.trim();
  return (
    <FlowbiteForm title={product ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm'}
      description={product ? 'Mã sản phẩm: ' + product.product_id : 'Thêm sản phẩm vào danh mục. Nhập hàng riêng tại màn hình Nhập hàng.'}
      busy={busy} error={error} actionLabel="Lưu sản phẩm" onClose={onClose} onSubmit={save}>
      <FlowbiteField id="product-name" label="Tên sản phẩm">
        <FlowbiteInput id="product-name" required maxLength={150} value={name}
          placeholder="Nhập tên sản phẩm" onChange={event => setName(event.target.value)} />
      </FlowbiteField>
      <FlowbiteField id="product-category" label="Loại sản phẩm">
        <FlowbiteSelect id="product-category" required value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">Chọn loại hàng</option>
          {categories.map(value => <option key={value} value={value}>{value}</option>)}
        </FlowbiteSelect>
      </FlowbiteField>
      <FlowbiteField id="product-price" label="Giá bán (VNĐ)">
        <FlowbiteInput id="product-price" required type="number" min="0.01" step="0.01" max="90071992547409.90"
          placeholder="Nhập giá bán" value={price} onChange={event => setPrice(event.target.value)} />
      </FlowbiteField>
      <FlowbiteField id="product-status" label="Trạng thái">
        <FlowbiteSelect id="product-status" value={status} onChange={event => setStatus(event.target.value as ProductStatus)}>
          <option>Đang bán</option><option>Ngừng bán</option>
        </FlowbiteSelect>
      </FlowbiteField>
      <div className="lg:col-span-2">
        <p className="mb-2 text-sm font-medium text-gray-900">Ảnh sản phẩm</p>
        {preview && (
          <div className="mb-4 flex items-center gap-4">
            <img key={preview} src={preview} alt="Xem trước ảnh sản phẩm" className="size-28 rounded-lg object-cover object-center" />
            <FlowbiteButton variant="secondary" onClick={clearImage}>Bỏ ảnh</FlowbiteButton>
          </div>
        )}
        <div className="flex w-full items-center justify-center">
          <button type="button" aria-label="Chọn ảnh sản phẩm" onClick={() => fileInputRef.current?.click()}
            onDragOver={event => event.preventDefault()}
            onDrop={event => { event.preventDefault(); if (!busy) chooseFile(event.dataTransfer.files?.[0]); }}
            className="flex h-32 w-full cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed border-gray-300 hover:bg-gray-50">
            <svg aria-hidden="true" className="size-9 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 16V4m-4 4 4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
            </svg>
            <span className="py-1 text-sm text-gray-600">{preview ? 'Chọn ảnh khác hoặc kéo thả vào đây' : 'Chọn ảnh hoặc kéo thả vào đây'}</span>
            <span className="text-xs text-gray-500">JPG, PNG hoặc WebP · Tối đa 5 MB</span>
          </button>
          <input ref={fileInputRef} id="product-image-file" type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp"
            onChange={event => { chooseFile(event.target.files?.[0]); event.target.value = ''; }} />
        </div>
        {file && <p className="mt-2 break-all text-xs text-gray-500">{file.name}</p>}
      </div>
    </FlowbiteForm>
  );
}
