import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
const require=createRequire(import.meta.url);
const databasePath=require.resolve('../src/config/database');
const query=vi.fn();
const input=vi.fn();
const dbRequest={ input, query };
input.mockReturnValue(dbRequest);
// Replace only the database boundary; exercise the real Express route/error map.
require.cache[databasePath]={ id:databasePath, filename:databasePath, loaded:true,
 exports:{ sql:require('mssql'), poolPromise:Promise.resolve({request:()=>dbRequest}) } };
const express=require('express');
const app=express();
app.use('/api',require('../src/routes/ptRoutes'));
app.use(require('../src/middleware/errorHandler'));

describe('PT commission API contract',()=>{
 beforeEach(()=>{query.mockReset();input.mockClear();});
 it('calls the shared calculation for the requested session month and preserves response fields',async()=>{
  const rows=[{trainer_id:1001,trainer_name:'Trainer',branch_id:11,branch_name:'Assignment A',
   year:2026,month:11,completed_sessions:2,rate:100000,commission:200000}];
  query.mockResolvedValue({recordset:rows});
  const r=await request(app).get('/api/pt/commissions?year=2026&month=11');
  expect(r.status).toBe(200);expect(r.body).toEqual(rows);
  expect(input.mock.calls.map(([name,,value])=>[name,value])).toEqual([['year',2026],['month',11]]);
  expect(query.mock.calls[0][0]).toContain('EXEC dbo.usp_GetPtCommissions');
 });
 it('returns 409 for invalid calculation data rather than a partial payroll',async()=>{
  query.mockRejectedValue(Object.assign(new Error('Missing effective assignment or rate'),{number:50002}));
  const r=await request(app).get('/api/pt/commissions?year=2026&month=11');
  expect(r.status).toBe(409);expect(r.body.message).toContain('Missing');
 });
 it('returns an empty list when there are no completed sessions',async()=>{
  query.mockResolvedValue({recordset:[]});
  expect((await request(app).get('/api/pt/commissions?year=2026&month=11')).body).toEqual([]);
 });
 it.each(['year=2026&month=13','year=0&month=1','year=2026','year=2026&month=1.5'])(
  'rejects invalid period %s before querying SQL',async(period)=>{
   expect((await request(app).get('/api/pt/commissions?'+period)).status).toBe(400);
   expect(query).not.toHaveBeenCalled();
  });
});
