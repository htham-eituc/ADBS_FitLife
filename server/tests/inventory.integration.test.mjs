import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import request from 'supertest';

const require = createRequire(import.meta.url);
const requested = process.env.npm_lifecycle_event === 'test:inventory:db';
if (requested) {
  require('dotenv').config({ path: fileURLToPath(new URL('../.env.product-test', import.meta.url)), quiet: true });
  if (process.env.DB_NAME !== 'fitline_hub_test') {
    throw new Error('Inventory tests must use fitline_hub_test.');
  }
}

describe.runIf(requested)('Inventory API to SQL Server', () => {
  let app, pool, sql, options;
  const products = new Set();
  const prefix = 'INVENTORY-TEST-' + randomUUID().slice(0, 8);
  const staffFor = branchId => options.staff.find(staff => staff.branch_id === branchId).staff_id;
  const productInput = name => ({ name: prefix + name, category: 'Đồ uống', price: 20000, status: 'Đang bán', image_url: null });

  beforeAll(async () => {
    app = require('../src/app');
    const database = require('../src/config/database');
    pool = await database.poolPromise;
    sql = database.sql;
    options = (await request(app).get('/api/catalog/options')).body;
    expect(options.branches.length).toBeGreaterThan(1);
  });

  afterAll(async () => {
    if (!pool) return;
    try {
      for (const id of products) {
        const result = await pool.request().input('id', sql.Int, id)
          .query('SELECT DISTINCT receipt_id FROM dbo.STOCK_RECEIPT_LINE WHERE product_id=@id');
        for (const receipt of result.recordset) {
          await pool.request().input('receipt', sql.Int, receipt.receipt_id)
            .query('DELETE FROM dbo.STOCK_RECEIPT_LINE WHERE receipt_id=@receipt; DELETE FROM dbo.STOCK_RECEIPT WHERE receipt_id=@receipt;');
        }
        await pool.request().input('id', sql.Int, id)
          .query('DELETE FROM dbo.STOCK WHERE product_id=@id; DELETE FROM dbo.PRODUCT WHERE product_id=@id;');
      }
    } finally {
      await pool.close();
    }
  });

  async function createProduct(name, receiptStock) {
    const response = await request(app).post('/api/products').send({
      ...productInput(name),
    });
    expect(response.status, response.body.message).toBe(201);
    products.add(response.body.product_id);
    if (receiptStock) {
      const received = await request(app).post('/api/stock-receipts').send({
        branch_id: receiptStock.branch_id,
        staff_id: receiptStock.staff_id,
        lines: [{ product_id: response.body.product_id, quantity: receiptStock.quantity, import_price: receiptStock.import_price }],
      });
      expect(received.status, received.body.message).toBe(201);
    }
    return response.body;
  }

  async function stock(productId, branchId = 1) {
    const response = await request(app).get('/api/inventory?branch_id=' + branchId);
    expect(response.status).toBe(200);
    return response.body.find(item => item.product_id === productId);
  }

  it('creates zero stock first, then receives stock only at the selected branch', async () => {
    const product = await createProduct(' initial');
    expect((await stock(product.product_id, 1)).quantity).toBe(0);
    expect((await stock(product.product_id, 2)).quantity).toBe(0);
    const failed = await request(app).post('/api/stock-receipts').send({
      branch_id: 1, staff_id: staffFor(2), lines: [{ product_id: product.product_id, quantity: 8, import_price: 1000 }],
    });
    expect(failed.status).toBe(400);
    expect((await stock(product.product_id, 1)).quantity).toBe(0);
    const received = await request(app).post('/api/stock-receipts').send({
      branch_id: 2, staff_id: staffFor(2), lines: [{ product_id: product.product_id, quantity: 8, import_price: 1000 }],
    });
    expect(received.status).toBe(201);
    expect((await stock(product.product_id, 2)).quantity).toBe(8);
    expect((await stock(product.product_id, 1)).quantity).toBe(0);
  });

  it('verifies demo section 5: quantity 5 at 60000, receipt detail, reloads and invalid input', async () => {
    const branch = options.branches.find(b => options.staff.some(s => s.branch_id === b.branch_id));
    const other = options.branches.find(b => b.branch_id !== branch.branch_id);
    const product = await createProduct(' demo-section-5');
    const line = { product_id: product.product_id, quantity: 5, import_price: 60000 };
    const receipt = { branch_id: branch.branch_id, staff_id: staffFor(branch.branch_id), lines: [line] };
    expect((await stock(product.product_id, branch.branch_id)).quantity).toBe(0);
    const response = await request(app).post('/api/stock-receipts').send(receipt);
    expect(response.status, response.body.message).toBe(201);
    expect(response.body.branch_id).toBe(receipt.branch_id);
    expect(response.body.staff_id).toBe(receipt.staff_id);
    expect(response.body.lines).toHaveLength(1);
    expect(response.body.lines[0]).toMatchObject(line);
    expect(response.body.lines[0].quantity * response.body.lines[0].import_price).toBe(300000);
    // Reloading the receipt list and stock endpoints must not post inventory again.
    for (let reload = 0; reload < 3; reload++) {
      const list = await request(app).get('/api/stock-receipts?branch_id=' + branch.branch_id);
      expect(list.status).toBe(200);
      const saved = list.body.filter(r => r.receipt_id === response.body.receipt_id);
      expect(saved).toHaveLength(1);
      expect(saved[0].lines[0]).toMatchObject(line);
      expect((await stock(product.product_id, branch.branch_id)).quantity).toBe(5);
      expect((await stock(product.product_id, other.branch_id)).quantity).toBe(0);
    }
    const countBefore = (await pool.request().query('SELECT COUNT(*) AS total FROM dbo.STOCK_RECEIPT;')).recordset[0].total;
    for (const invalidLines of [[], [{ ...line, quantity: 0 }], [{ ...line, quantity: -1 }], [{ ...line, import_price: 0 }], [{ ...line, import_price: -1 }]]) {
      const invalid = await request(app).post('/api/stock-receipts').send({ ...receipt, lines: invalidLines });
      expect(invalid.status).toBe(400); expect(invalid.body.message).toBeTruthy();
      expect((await stock(product.product_id, branch.branch_id)).quantity).toBe(5);
      expect((await stock(product.product_id, other.branch_id)).quantity).toBe(0);
    }
    const countAfter = (await pool.request().query('SELECT COUNT(*) AS total FROM dbo.STOCK_RECEIPT;')).recordset[0].total;
    expect(countAfter).toBe(countBefore);
    const db = await pool.request().input('receipt', sql.Int, response.body.receipt_id)
      .input('product', sql.Int, product.product_id).input('branch', sql.Int, branch.branch_id)
      .query('SELECT branch_id,staff_id FROM dbo.STOCK_RECEIPT WHERE receipt_id=@receipt; SELECT product_id,quantity,import_price FROM dbo.STOCK_RECEIPT_LINE WHERE receipt_id=@receipt; SELECT quantity FROM dbo.STOCK WHERE product_id=@product AND branch_id=@branch;');
    expect(db.recordsets[0][0]).toMatchObject({ branch_id: receipt.branch_id, staff_id: receipt.staff_id });
    expect(db.recordsets[1][0]).toMatchObject(line);
    expect(db.recordsets[2][0].quantity).toBe(5);
  });

  it('receives multiple products and persists the receipt and branch quantities', async () => {
    const first = await createProduct(' first');
    const second = await createProduct(' second');
    const response = await request(app).post('/api/stock-receipts').send({
      branch_id: 1, staff_id: staffFor(1), lines: [
        { product_id: first.product_id, quantity: 3, import_price: 1000 },
        { product_id: second.product_id, quantity: 4, import_price: 2000 },
      ],
    });
    expect(response.status, response.body.message).toBe(201);
    expect(Number.isInteger(response.body.receipt_id)).toBe(true);
    expect(response.body.lines).toHaveLength(2);
    expect((await stock(first.product_id)).quantity).toBe(3);
    expect((await stock(second.product_id)).quantity).toBe(4);
    const receipts = (await request(app).get('/api/stock-receipts?branch_id=1')).body;
    expect(receipts.find(item => item.receipt_id === response.body.receipt_id).lines).toHaveLength(2);
  });

  it('rolls back all receipt lines when one product is invalid', async () => {
    const product = await createProduct(' invalid line');
    const response = await request(app).post('/api/stock-receipts').send({
      branch_id: 1, staff_id: staffFor(1), lines: [
        { product_id: product.product_id, quantity: 2, import_price: 1000 },
        { product_id: 2147483647, quantity: 1, import_price: 1000 },
      ],
    });
    expect(response.status).toBe(400);
    expect((await stock(product.product_id)).has_stock).toBe(true);
    expect((await stock(product.product_id)).quantity).toBe(0);
    const lines = await pool.request().input('id', sql.Int, product.product_id)
      .query('SELECT receipt_id FROM dbo.STOCK_RECEIPT_LINE WHERE product_id=@id');
    expect(lines.recordset).toHaveLength(0);
  });

  it('adjusts stock and retains every branch row even at zero quantity', async () => {
    const product = await createProduct(' adjustment', { branch_id: 1, staff_id: staffFor(1), quantity: 8, import_price: 1000 });
    const url = '/api/inventory/1/' + product.product_id;
    expect((await request(app).put(url).send({ quantity: 7, expected_quantity: 8 })).status).toBe(204);
    expect((await stock(product.product_id)).quantity).toBe(7);
    expect((await request(app).put(url).send({ quantity: 6, expected_quantity: 8 })).status).toBe(409);
    expect((await request(app).put(url).send({ quantity: 0, expected_quantity: 7 })).status).toBe(204);
    expect((await request(app).delete(url).send({ quantity: 0, expected_quantity: 0 })).status).toBe(404);
    expect((await stock(product.product_id)).has_stock).toBe(true);
    expect((await stock(product.product_id)).quantity).toBe(0);
    expect((await request(app).delete('/api/products/' + product.product_id)).status).toBe(409);
    const rows = await pool.request().input('id', sql.Int, product.product_id)
      .query('SELECT COUNT(*) AS total FROM dbo.STOCK WHERE product_id=@id');
    expect(rows.recordset[0].total).toBe(options.branches.length);
  });

  it('rejects missing, malformed and nonexistent branch selections', async () => {
    for (const url of ['/api/inventory', '/api/inventory?branch_id=0', '/api/inventory?branch_id=abc']) {
      expect((await request(app).get(url)).status).toBe(400);
    }
    expect((await request(app).get('/api/inventory?branch_id=2147483647')).status).toBe(404);
  });

  it('rolls back the receipt if cumulative quantity overflows INT', async () => {
    const product = await createProduct(' overflow', { branch_id: 1, staff_id: staffFor(1), quantity: 2147483647, import_price: 1 });
    const before = (await pool.request().query('SELECT COUNT(*) AS total FROM dbo.STOCK_RECEIPT')).recordset[0].total;
    const response = await request(app).post('/api/stock-receipts').send({
      branch_id: 1, staff_id: staffFor(1), lines: [{ product_id: product.product_id, quantity: 1, import_price: 1 }],
    });
    expect(response.status).toBe(400);
    expect((await stock(product.product_id)).quantity).toBe(2147483647);
    const after = (await pool.request().query('SELECT COUNT(*) AS total FROM dbo.STOCK_RECEIPT')).recordset[0].total;
    expect(after).toBe(before);
  });

  it('DB rejects negative stock outside HTTP', async () => {
    const product = await createProduct(' negative', { branch_id: 1, staff_id: staffFor(1), quantity: 1, import_price: 1000 });
    await expect(pool.request().input('id', sql.Int, product.product_id)
      .query('UPDATE dbo.STOCK SET quantity=-1 WHERE product_id=@id')).rejects.toMatchObject({ number: 547 });
  });

  it('keeps the same product inventory independent between branches', async () => {
    const product = await createProduct(' branches', { branch_id: 1, staff_id: staffFor(1), quantity: 2, import_price: 1000 });
    expect((await request(app).post('/api/stock-receipts').send({
      branch_id: 2, staff_id: staffFor(2), lines: [{ product_id: product.product_id, quantity: 5, import_price: 1000 }],
    })).status).toBe(201);
    expect((await stock(product.product_id, 1)).quantity).toBe(2);
    expect((await stock(product.product_id, 2)).quantity).toBe(5);
    const storefront = (await request(app).get('/api/products?branch_id=2')).body;
    expect(storefront.find(item => item.product_id === product.product_id).stock_quantity).toBe(5);
  });

  it('rejects duplicate lines and invalid quantities without creating a receipt', async () => {
    const product = await createProduct(' validation');
    const line = { product_id: product.product_id, quantity: 1, import_price: 1000 };
    for (const lines of [[line, line], [{ ...line, quantity: -1 }], [{ ...line, import_price: 0 }]]) {
      expect((await request(app).post('/api/stock-receipts').send({ branch_id: 1, staff_id: staffFor(1), lines })).status).toBe(400);
    }
    expect((await stock(product.product_id)).has_stock).toBe(true);
    expect((await stock(product.product_id)).quantity).toBe(0);
  });
});
