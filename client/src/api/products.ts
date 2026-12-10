import { request } from "./http";

export const PRODUCT_CATEGORIES = ["Phụ kiện", "Đồ uống", "Thực phẩm bổ sung", "Đồ ăn nhẹ"];

export type ProductStatus = "Đang bán" | "Ngừng bán";
export type ProductInput = {
  name: string;
  category: string;
  price: number;
  status: ProductStatus;
  image_url: string | null;
};
export type Product = ProductInput & {
  product_id: number;
  stock_count: number;
  stock_quantity_total: number;
  receipt_count: number;
  invoice_count: number;
  stock_quantity: number | null;
  branch_status: string | null;
  available: boolean | null;
};

export function hasProductReferences(product: Product) {
  return product.stock_quantity_total + product.receipt_count + product.invoice_count > 0;
}

async function changed<T>(operation: Promise<T>): Promise<T> {
  const result = await operation;
  window.dispatchEvent(new Event("fitlife:products-changed"));
  window.dispatchEvent(new Event("fitlife:catalog-changed"));
  return result;
}
export const productApi = {
  uploadImage: (file: File) => request<{ image_url: string }>("/products/image", {
    method: "POST", body: file, headers: { "Content-Type": file.type || "application/octet-stream" },
  }),
  list: (signal?: AbortSignal, branchId?: number) => request<Product[]>("/products" + (branchId ? "?branch_id=" + branchId : ""), { signal }),
  get: (id: number) => request<Product>("/products/" + id),
  create: (product: ProductInput) => changed(request<Product>("/products", { method: "POST", body: JSON.stringify(product) })),
  update: (id: number, product: ProductInput) => changed(request<Product>("/products/" + id, { method: "PUT", body: JSON.stringify(product) })),
  remove: (id: number) => changed(request<void>("/products/" + id, { method: "DELETE" })),
};
