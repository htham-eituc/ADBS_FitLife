import type { Product } from "@/api/products";

export function storefrontProduct(product: Product) {
  return {
    id: "SP" + String(product.product_id).padStart(2, "0"),
    name: product.name,
    type: product.category,
    price: product.price,
    image: product.image_url,
    stock: product.stock_quantity ?? 0,
    available: product.available === true,
    stockLabel: product.branch_status !== 'Mở cửa' ? 'Tạm đóng'
      : product.status !== 'Đang bán' ? 'Ngừng bán' : undefined,
  };
}

import type {Plan} from '@/api/catalog';
export function storefrontPlan(plan:Plan){return {id:plan.plan_code,name:plan.name,type:'Gói dịch vụ',price:plan.price,image:plan.image_url,months:plan.duration_months,sessions:plan.service_name==='Spa'?1:plan.session_count,duration:plan.service_name==='Spa'?'1 lượt':plan.session_count?plan.session_count+' buổi':plan.duration_months+' tháng'};}
