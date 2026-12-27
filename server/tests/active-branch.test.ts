import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';

const {request}=vi.hoisted(()=>({request:vi.fn()}));
vi.mock('@/api/http',()=>({request}));
let storage:Map<string,string>;
const key='fitlife.active-branch';
const rows=[{branch_id:12,name:'Second'},{branch_id:11,name:'First'}];
beforeEach(()=>{
 vi.resetModules();request.mockReset();storage=new Map();
 vi.stubGlobal('sessionStorage',{
  getItem:(name:string)=>storage.get(name)??null,
  setItem:(name:string,value:string)=>storage.set(name,value),
  removeItem:(name:string)=>storage.delete(name),
 });
});
afterEach(()=>vi.unstubAllGlobals());
const load=()=>import('@/data/active-branch');

describe('shared database branch selection',()=>{
 it.each([undefined,'1','999'])('defaults missing/stale selection %s to the lowest real ID',async saved=>{
  if(saved)storage.set(key,saved);
  const store=await load();
  expect(store.getActiveBranch()).toBe(0);
  request.mockResolvedValue(rows);
  await store.refreshBranches();
  expect(store.getActiveBranch()).toBe(11);
  expect(storage.get(key)).toBe('11');
 });
 it('keeps a saved branch only after verifying it exists',async()=>{
  storage.set(key,'12');const store=await load();
  expect(store.getActiveBranch()).toBe(0);
  request.mockResolvedValue(rows);await store.refreshBranches();
  expect(store.getActiveBranch()).toBe(12);
 });
 it('shares an in-flight load and exposes no branch until it completes',async()=>{
  const store=await load();let resolve!:(value:typeof rows)=>void;
  request.mockReturnValue(new Promise(done=>{resolve=done;}));
  const first=store.refreshBranches(),second=store.refreshBranches();
  expect(first).toBe(second);expect(request).toHaveBeenCalledTimes(1);
  expect(store.getActiveBranch()).toBe(0);
  resolve(rows);await first;expect(store.getActiveBranch()).toBe(11);
 });
 it('persists valid switches and ignores IDs absent from the database',async()=>{
  const store=await load();request.mockResolvedValue(rows);await store.refreshBranches();
  store.selectBranch(12);expect(store.getActiveBranch()).toBe(12);
  expect(storage.get(key)).toBe('12');
  for(const id of [1,999,0,-1,1.5])store.selectBranch(id);
  expect(store.getActiveBranch()).toBe(12);
 });
 it('replaces a removed branch and clears selection when no branches remain',async()=>{
  const store=await load();request.mockResolvedValue(rows);await store.refreshBranches();
  request.mockResolvedValue([rows[0]]);await store.refreshBranches();
  expect(store.getActiveBranch()).toBe(12);
  request.mockResolvedValue([]);await store.refreshBranches();
  expect(store.getActiveBranch()).toBe(0);expect(storage.has(key)).toBe(false);
 });
 it('allows retry after a failed initial load',async()=>{
  const store=await load();request.mockRejectedValueOnce(new Error('Offline'));
  await expect(store.refreshBranches()).rejects.toThrow('Offline');
  expect(store.getActiveBranch()).toBe(0);
  request.mockResolvedValue(rows);await store.refreshBranches();
  expect(store.getActiveBranch()).toBe(11);
 });
 it('validates selections made while branches are loading',async()=>{
  const store=await load();store.selectBranch(12);
  expect(store.getActiveBranch()).toBe(0);
  request.mockResolvedValue(rows);await store.refreshBranches();
  expect(store.getActiveBranch()).toBe(12);
 });
});
