import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe,it,expect } from 'vitest';
import PtCommissionBreakdown from '@/components/shared/PtCommissionBreakdown';
import type { Commission } from '@/api/staff-pt';

const rows:Commission[]=[
 {trainer_id:7,trainer_name:'Selected trainer',branch_id:11,branch_name:'Paying branch A',completed_sessions:2,rate:100000,commission:200000},
 {trainer_id:7,trainer_name:'Selected trainer',branch_id:12,branch_name:'Paying branch B',completed_sessions:3,rate:100000,commission:300000},
 {trainer_id:8,trainer_name:'Other trainer',branch_id:13,branch_name:'Other trainer branch',completed_sessions:9,rate:100000,commission:900000},
];
describe('PT commission paying-branch breakdown',()=>{
 it('shows all paying branches for the selected trainer and their combined total',()=>{
  const html=renderToStaticMarkup(<PtCommissionBreakdown rows={rows} trainerId={7}/>);
  expect(html).toContain('Paying branch A');expect(html).toContain('Paying branch B');
  expect(html).not.toContain('Other trainer branch');
  expect(html).toContain((500000).toLocaleString('vi-VN')+' ₫');
  expect(html).toContain('Chi nhánh phải trả');
 });
 it('shows a truthful empty period',()=>{
  const html=renderToStaticMarkup(<PtCommissionBreakdown rows={rows} trainerId={99}/>);
  expect(html).toContain('không có buổi PT hoàn thành');
  expect(html).not.toContain('Paying branch A');
 });
 it.each([{loading:true,error:''},{loading:false,error:'Missing rate'}])(
  'does not expose stale rows/totals while unavailable: %o',props=>{
   const html=renderToStaticMarkup(<PtCommissionBreakdown rows={rows} trainerId={7} {...props}/>);
   expect(html).not.toContain('Paying branch A');
   expect(html).not.toContain((500000).toLocaleString('vi-VN')+' ₫');
   if(props.error)expect(html).toContain(props.error);
  });
 it('requires a trainer rather than showing all trainers as one payroll',()=>{
  const html=renderToStaticMarkup(<PtCommissionBreakdown rows={rows} trainerId={0}/>);
  expect(html).toContain('Chọn HLV');expect(html).not.toContain('Paying branch A');
 });
});
