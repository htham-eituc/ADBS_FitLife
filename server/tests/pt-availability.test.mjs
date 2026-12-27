import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
const require = createRequire(import.meta.url);
const query = vi.fn(), input = vi.fn();
const dbRequest = {query, input};
input.mockReturnValue(dbRequest);
const path = require.resolve('../src/config/database');
require.cache[path] = {id: path, filename: path, loaded: true,
  exports: {sql: require('mssql'), poolPromise: Promise.resolve({request: () => dbRequest})}};
const express = require('express');
const app = express();
app.use('/api', require('../src/routes/ptRoutes'));
app.use(require('../src/middleware/errorHandler'));
beforeEach(() => {query.mockReset(); input.mockClear();});
describe('PT availability API', () => {
  it('passes the selected hosting branch, day and member to SQL', async () => {
    const rows = [{trainer_id: 7, trainer_name: 'Visiting trainer', start_time: '10:00', avg_rating: null}];
    query.mockResolvedValue({recordset: rows});
    const response = await request(app).get('/api/pt/availability?branch_id=2&appt_date=2026-12-29&member_id=9');
    expect(response.status).toBe(200);
    expect(response.body).toEqual(rows);
    expect(input.mock.calls.map(([key,,value]) => [key,value])).toEqual([['branch','2'],['date','2026-12-29'],['member','9']]);
  });
  it.each(['branch_id=0&appt_date=2026-12-29', 'branch_id=2&appt_date=2026-02-30', 'branch_id=2&appt_date=2026-12-29&member_id=-1'])(
    'rejects invalid filters before querying: %s', async filters => {
      expect((await request(app).get('/api/pt/availability?' + filters)).status).toBe(400);
      expect(query).not.toHaveBeenCalled();
    });
});
