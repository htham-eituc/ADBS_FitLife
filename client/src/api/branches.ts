import { catalogMutation, type Branch } from './catalog';
export type BranchInput = {
  name: string; street: string; ward: string; city: string;
  open_time: string; close_time: string; capacity: number;
  status: 'Mở cửa' | 'Tạm đóng'; phones: string[]; service_ids: number[];
  amenities: { amenity_id: number; quantity: number }[];
  confirm_service_removal?: boolean;
};
export type BranchDetail = Branch & BranchInput & {
  gate_count: number; manager_count: number; manager_names: string | null;
  assigned_staff_count: number; booked_pt_count: number; present_count: number;
  services: { service_id: number; name: string }[];
};
export const branchApi = {
  save: (id: number | null, body: BranchInput) => catalogMutation<BranchDetail>('/branches' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', body),
  remove: (id: number) => catalogMutation<void>('/branches/' + id, 'DELETE'),
};
