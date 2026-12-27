import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe,it,expect,vi,beforeEach } from 'vitest';
const state=vi.hoisted(()=>({data:null as any,error:'',loading:false}));
vi.mock('@/hooks/use-resource',()=>({useResource:(url:string)=>url==='/catalog/options'?{data:{branches:[{branch_id:1,name:'Test branch'}]},error:'',loading:false,reload:()=>{}}:url.startsWith('/reports/operations')?{data:{occupancy:[],inventory:[],trainers:[]},error:'',loading:false,reload:()=>{}}:url.includes('/invoices')?{data:[],error:'',loading:false,reload:()=>{}}:url.startsWith('/reports/finance')||url.startsWith('/loyalty?')?{...state,reload:()=>{}}:(()=>{throw new Error('Unexpected resource URL: '+url)})()}));
vi.mock('@/data/active-branch',()=>({useActiveBranch:()=>1,selectBranch:()=>{}}));
vi.mock('@/data/member-characters',()=>({useActiveMember:()=>({id:'HV0001',phone:'0900000001'})}));
vi.mock('@/components/shared/RevenueChart',()=>({default:()=>React.createElement('div',null,'Revenue chart')}));
import FinancialReports from '@/components/shared/FinancialReports';
import Rewards from '@/pages/Rewards';
import Billing from '@/pages/Billing';
const finance=()=>({summary:{invoices:1,revenue:900,discount:100},branches:[{branch_id:1,branch_name:'Actual branch',invoices:1,revenue:900}],daily:[{day:'2026-01-01',revenue:900}],popular:[{kind:'product',item_id:'1',name:'Real product',quantity:2,gross_revenue:1000}],tiers:[{tier_id:1,tier_name:'Silver',min_annual_spend:0,discount_pct:0,members:3}],payments:[{txn_id:5,invoice_id:8,member_name:'Actual member',branch_name:'Actual branch',txn_time:'2026-01-01T12:00:00',amount:900,result:'Success',payment_method:'Cash'}]});
beforeEach(()=>{state.data=null;state.error='';state.loading=false;});
describe('Financial and loyalty screens',()=>{
 it('renders only the first 50 payments and exposes navigation for the rest',()=>{
  const report=finance();
  const payments=Array.from({length:51},(_,i)=>({
   ...report.payments[0],txn_id:i+1,member_name:'Member-'+(i+1)
  }));
  state.data={...report,payments};
  const html=renderToStaticMarkup(<FinancialReports system/>);
  expect(html).toContain('Member-50');
  expect(html).not.toContain('Member-51');
  expect(html).toContain('Trang 1 / 2');
  expect(html).toContain('Trang sau');
 });
 it('renders database report values and payment records',()=>{state.data=finance();const html=renderToStaticMarkup(<FinancialReports system/>);expect(html).toContain('Actual branch');expect(html).toContain('Real product');expect(html).toContain('Actual member');expect(html).toContain('before invoice discounts');});
 it('renders a truthful empty report',()=>{state.data={...finance(),summary:{invoices:0,revenue:0,discount:0},branches:[],daily:[],popular:[],payments:[]};expect(renderToStaticMarkup(<FinancialReports/>)).toContain('No paid invoices');});
 it('renders recoverable API errors',()=>{state.error='Database unavailable';expect(renderToStaticMarkup(<FinancialReports/>)).toContain('Database unavailable');});
 it('renders loading without fabricated totals',()=>{state.loading=true;const html=renderToStaticMarkup(<FinancialReports/>);expect(html).not.toContain('Actual branch');expect(html).not.toContain('NaN');});
 it('handles highest tier without an invalid progress value',()=>{state.data={year:2026,member:{points:10,spending:20000000,tier_name:'Platinum',next_threshold:null,next_tier:null},history:[],tiers:[]};const html=renderToStaticMarkup(<Rewards/>);expect(html).toContain('Highest tier reached');expect(html).toContain('No points recorded');expect(html).not.toContain('NaN');});
 it('renders points history linked to invoices',()=>{state.data={year:2026,member:{points:10,spending:1000000,tier_name:'Silver',next_threshold:10000000,next_tier:'Gold'},history:[{txn_id:2,invoice_id:18,points:10,created_at:'2026-01-01',branch_name:'Actual branch'}],tiers:[]};const html=renderToStaticMarkup(<Rewards/>);expect(html).toContain('#18');expect(html).toContain('Actual branch');expect(html).toContain('Gold');});
 it('renders billing filters and empty history without demo records',()=>{const html=renderToStaticMarkup(<Billing/>);expect(html).toContain('Created from');expect(html).toContain('Payment transaction history');expect(html).not.toContain('NaN');});
});
