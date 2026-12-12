import { request } from './http';

export type Branch = {
  branch_id: number;
  name: string;
  street: string;
  ward: string;
  city: string;
  capacity: number;
  status: string;
};
export type Staff = {
  staff_id: number;
  full_name: string;
  branch_id: number;
  position: string;
};
export type Options = { branches: Branch[]; staff: Staff[] };
export type ServiceInput = {
  name: string;
  description: string | null;
  image_url: string | null;
  branch_ids: number[];
  confirm_service_removal?: boolean;
};
export type Service = ServiceInput & { service_id: number; plan_count: number; active_member_count: number };
export type PlanInput = {
  service_id: number;
  name: string;
  price: number;
  status: string;
  image_url: string | null;
  duration_months: number | null;
  session_count: number | null;
};
export type Plan = PlanInput & { plan_code: string; service_name: string; usage_count: number };
export type AmenityInput = {
  name: string;
  description: string | null;
  branches: { branch_id: number; quantity: number }[];
};
export type Amenity = AmenityInput & { amenity_id: number };
export type InventoryRow = {
  product_id: number;
  name: string;
  category: string;
  price: number;
  status: string;
  image_url: string | null;
  branch_id: number;
  quantity: number;
  has_stock: boolean;
};
export type ReceiptInput = {
  branch_id: number;
  staff_id: number;
  lines: { product_id: number; quantity: number; import_price: number }[];
};
export type Receipt = Omit<ReceiptInput, 'lines'> & {
  receipt_id: number;
  branch_name: string;
  staff_name: string;
  received_at: string;
  lines: (ReceiptInput['lines'][number] & { product_name: string; line_no: number })[];
};

export async function catalogMutation<T>(url: string, method: string, body?: unknown): Promise<T> {
  const result = await request<T>(url, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  window.dispatchEvent(new Event('fitlife:catalog-changed'));
  window.dispatchEvent(new Event('fitlife:products-changed'));
  return result;
}

export type MemberBranchCatalog = {
  branches: (Pick<Branch,'branch_id'|'name'|'street'|'ward'|'city'|'status'> & {open_time:string;close_time:string;phones:string[]})[];
  services: Pick<Service,'service_id'|'name'|'description'|'image_url'|'branch_ids'>[];
  amenities: Amenity[];
};

export const catalogApi = {
  uploadServiceImage: (file: File) => request<{image_url:string}>('/services/image', {
    method:'POST',body:file,headers:{'Content-Type':file.type||'application/octet-stream'},
  }),
  saveService: (id: number | null, body: ServiceInput) =>
    catalogMutation<Service>('/services' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', body),
  deleteService: (id: number) => catalogMutation<void>('/services/' + id, 'DELETE'),
  savePlan: (id: string | null, body: PlanInput) =>
    catalogMutation<Plan>('/service-plans' + (id ? '/' + encodeURIComponent(id) : ''), id ? 'PUT' : 'POST', body),
  deletePlan: (id: string) => catalogMutation<void>('/service-plans/' + encodeURIComponent(id), 'DELETE'),
  saveAmenity: (id: number | null, body: AmenityInput) =>
    catalogMutation<Amenity>('/amenities' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', body),
  deleteAmenity: (id: number) => catalogMutation<void>('/amenities/' + id, 'DELETE'),
  receipt: (body: ReceiptInput) => catalogMutation<Receipt>('/stock-receipts', 'POST', body),
  adjust: (branch: number, product: number, body: { quantity: number; expected_quantity: number }) =>
    catalogMutation<void>('/inventory/' + branch + '/' + product, 'PUT', body),
};

export function effectiveStaff(options: Options | null, branchId: number, staffId: number) {
  const eligible = (options?.staff ?? []).filter(staff => staff.branch_id === branchId);
  return eligible.find(staff => staff.staff_id === staffId)?.staff_id ?? eligible[0]?.staff_id ?? 0;
}
