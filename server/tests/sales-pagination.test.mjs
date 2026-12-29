import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';

const require = createRequire(import.meta.url);
const databasePath = require.resolve('../src/config/database');
const query = vi.fn();
const dbRequest = { input: vi.fn(), query };
dbRequest.input.mockReturnValue(dbRequest);
require.cache[databasePath] = { id: databasePath, filename: databasePath, loaded: true,
  exports: { sql: require('mssql'), poolPromise: Promise.resolve({ request: () => dbRequest }) } };
const express = require('express');
const app = express();
app.use('/api', require('../src/routes/inventoryRoutes'));
app.use('/api', require('../src/routes/invoiceRoutes'));
app.use(require('../src/middleware/errorHandler'));

describe('Sales list pagination', () => {
  beforeEach(() => { query.mockReset(); dbRequest.input.mockClear(); });

  it('returns a page of inventory with total count and a search across all stock', async () => {
    const items = [{ product_id: 12, name: 'Water', quantity: 3 }];
    query.mockResolvedValue({ recordset: items, recordsets: [items, [{ total: 25 }]] });
    const response = await request(app).get('/api/inventory?branch_id=1&page=2&page_size=10&search=Water');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items, total: 25, page: 2, pageSize: 10 });
    expect(dbRequest.input.mock.calls).toEqual(expect.arrayContaining([
      ['offset', expect.anything(), 10], ['search', expect.anything(), 'water'],
    ]));
  });

  it('returns receipt details with pagination metadata', async () => {
    const receipts = [{ receipt_id: 5 }];
    const lines = [{ receipt_id: 5, line_no: 1 }];
    query.mockResolvedValue({ recordsets: [receipts, lines, [{ total: 120 }]] });
    const response = await request(app).get('/api/stock-receipts?branch_id=1&page=11&page_size=10');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [{ receipt_id: 5, lines }], total: 120, page: 11, pageSize: 10 });
    expect(dbRequest.input.mock.calls).toContainEqual(['offset', expect.anything(), 100]);
  });

  it('preserves the inventory array response for existing callers', async () => {
    query.mockResolvedValue({ recordset: [{ product_id: 1 }] });
    const response = await request(app).get('/api/inventory?branch_id=1');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ product_id: 1 }]);
  });

  it('passes the POS limit to the database', async () => {
    query.mockResolvedValue({ recordsets: [[{ invoice_id: 9 }], [], []] });
    const response = await request(app).get('/api/invoices?branch_id=1&limit=10');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ invoice_id: 9, lines: [], payments: [] }]);
    expect(dbRequest.input.mock.calls).toContainEqual(['limit', expect.anything(), 10]);
  });

  it.each([
    '/inventory?branch_id=1&page=0', '/inventory?branch_id=1&page_size=101',
    '/stock-receipts?page=-1', '/stock-receipts?page=1.5',
    '/stock-receipts?page=999999999999', '/invoices?limit=0', '/invoices?limit=101',
  ])('rejects invalid parameters before database access: %s', async url => {
    expect((await request(app).get('/api' + url)).status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});
