import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {beforeEach,describe,it,expect,vi} from 'vitest';
const state=vi.hoisted(()=>({branch:0,loading:true,error:''}));
vi.mock('@/data/active-branch',()=>({
 useActiveBranch:()=>state.branch,
 useBranchLoadState:()=>({loading:state.loading,error:state.error}),
 refreshBranches:vi.fn(),
}));
import BranchBootstrap from '@/components/shared/BranchBootstrap';
const render=()=>{
 const screen=vi.fn(()=> <p>Branch data screen</p>);
 const html=renderToStaticMarkup(<BranchBootstrap>{React.createElement(screen)}</BranchBootstrap>);
 return {html,screen};
};
beforeEach(()=>{state.branch=0;state.loading=true;state.error='';});
describe('branch startup boundary',()=>{
 it('does not mount screens or their data requests before branch validation',()=>{
  const {html,screen}=render();expect(screen).not.toHaveBeenCalled();
  expect(html).toContain('Đang tải chi nhánh');
 });
 it('shows a retryable API error without mounting screens',()=>{
  state.loading=false;state.error='Offline';const {html,screen}=render();
  expect(screen).not.toHaveBeenCalled();expect(html).toContain('Offline');expect(html).toContain('Thử lại');
 });
 it('shows an explicit empty state instead of sending branch zero',()=>{
  state.loading=false;const {html,screen}=render();
  expect(screen).not.toHaveBeenCalled();expect(html).toContain('Chưa có chi nhánh nào');
 });
 it('mounts screens with a valid database branch',()=>{
  state.branch=11;state.loading=false;const {html,screen}=render();
  expect(screen).toHaveBeenCalled();expect(html).toContain('Branch data screen');
 });
 it('keeps screens available during background refresh',()=>{
  state.branch=12;const {screen}=render();expect(screen).toHaveBeenCalled();
 });
});
