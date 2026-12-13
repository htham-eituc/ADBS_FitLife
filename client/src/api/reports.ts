export type Tier = { tier_id:number; tier_name:string; min_annual_spend:number; discount_pct:number; members:number };
export type FinanceReport = {
 summary:{invoices:number; revenue:number; discount:number};
 branches:{branch_id:number; branch_name:string; invoices:number; revenue:number}[];
 daily:{day:string; revenue:number}[];
 popular:{kind:string; item_id:string; name:string; quantity:number|string; gross_revenue:number}[];
 topPlansSixMonths:{plan_code:string; name:string; quantity:number|string; gross_revenue:number}[];
 payments:{txn_id:number; invoice_id:number; member_id:number; member_name:string; branch_name:string; amount:number; result:string; txn_time:string; payment_method:string|null}[];
 tiers:Tier[];
};
export type Loyalty = {
 year:number;
 member:{member_id:number; full_name:string; points:number; spending:number; tier_name:string; discount_pct:number; next_tier:string|null; next_threshold:number|null};
 history:{txn_id:number; invoice_id:number; points:number; created_at:string; branch_name:string}[];
 tiers:Tier[];
};
