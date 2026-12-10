import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
const require = createRequire(import.meta.url);
const requested = process.env.npm_lifecycle_event === 'test:products:db';
if (requested) {
  require('dotenv').config({
    path: fileURLToPath(new URL('../.env.product-test', import.meta.url)), quiet: true,
  });
}
if (requested && process.env.DB_NAME !== 'fitline_hub_test') {
  throw new Error('Product DB tests must use fitline_hub_test. Refusing to run.');
}

// Opt-in: npm run test:products:db -w server loads the separate test config.
// Only records created by this suite are cleaned up; existing fixtures stay intact.
describe.runIf(requested)('Product HTTP → repository → SQL Server', () => {
  let app, pool, sql;
  const created = new Set();
  const uploaded = new Set();
  const payload = { name: 'CRUD integration test', category: 'Phụ kiện', price: 12345.67, status: 'Đang bán', image_url: '/images/test.png' };
  beforeAll(async () => {
    app = require('../src/app');
    const database = require('../src/config/database');
    sql = database.sql;
    pool = await database.poolPromise;
    expect((await pool.request().query('SELECT DB_NAME() AS name')).recordset[0].name).toBe('fitline_hub_test');
  });
  afterAll(async () => {
    if (!pool) return;
    try {
      for (const id of created) {
        await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.STOCK WHERE product_id = @id; DELETE FROM dbo.PRODUCT WHERE product_id = @id;');
      }
    } finally {
      for (const filename of uploaded) {
        const { PRODUCT_IMAGE_DIRECTORY } = require('../src/config/storage');
        await unlink(path.join(PRODUCT_IMAGE_DIRECTORY, filename)).catch(() => {});
      }
      await pool.close();
    }
  });
  const create = async (patch = {}) => {
    const response = await request(app).post('/api/products').send({ ...payload, ...patch });
    expect(response.status).toBe(201);
    created.add(response.body.product_id);
    return response.body;
  };
  it('creates without ID, persists trimmed fields/image and reads by ID/list', async () => {
    const product = await create({ name: '  CRUD integration test  ' });
    expect(Number.isInteger(product.product_id)).toBe(true);
    expect(product.name).toBe(payload.name);
    expect(product.price).toBe(12345.67);
    expect(product.image_url).toBe(payload.image_url);
    const detail = await request(app).get('/api/products/' + product.product_id);
    expect(detail.status).toBe(200); expect(detail.body).toEqual(product);
    const list = await request(app).get('/api/products');
    expect(list.status).toBe(200); expect(list.body.some((row) => row.product_id === product.product_id)).toBe(true);
    const db = await pool.request().input('id', sql.Int, product.product_id).query('SELECT name, image_url FROM dbo.PRODUCT WHERE product_id = @id');
    expect(db.recordset[0].name).toBe(payload.name);
  });
  it('updates price, name, status and clears image; deletes an unused product', async () => {
    const product = await create();
    const updated = await request(app).put('/api/products/' + product.product_id).send({ ...payload, name: 'Updated product', price: 50000, status: 'Ngừng bán', image_url: null });
    expect(updated.status).toBe(200); expect(updated.body.name).toBe('Updated product'); expect(updated.body.price).toBe(50000); expect(updated.body.image_url).toBeNull();
    expect((await request(app).delete('/api/products/' + product.product_id)).status).toBe(204);
    expect((await request(app).get('/api/products/' + product.product_id)).status).toBe(404);
  });
  it('rejects manual IDs, invalid price/URL and malformed path IDs', async () => {
    for (const patch of [{ product_id: 777 }, { price: -1 }, { price: 1.234 }, { image_url: 'javascript:alert(1)' }, { name: '   ' }]) {
      expect((await request(app).post('/api/products').send({ ...payload, ...patch })).status).toBe(400);
    }
    for (const id of ['0', '-1', '1.5', 'abc', '2147483648']) {
      expect((await request(app).get('/api/products/' + id)).status).toBe(400);
    }
  });
  it('rejects receiving stock through the product-creation endpoint', async () => {
    const response = await request(app).post('/api/products').send({
      ...payload, initial_stock: { branch_id: 1, staff_id: 21, quantity: 5, import_price: 1000 },
    });
    expect(response.status).toBe(400);
  });
  it('returns 400 for malformed JSON and non-object product bodies', async () => {
    expect((await request(app).post('/api/products').set('Content-Type', 'application/json').send('{bad json')).status).toBe(400);
    expect((await request(app).post('/api/products').send([])).status).toBe(400);
  });
  it('returns 404 for update/delete of a missing valid ID', async () => {
    const product = await create();
    expect((await request(app).delete('/api/products/' + product.product_id)).status).toBe(204);
    expect((await request(app).put('/api/products/' + product.product_id).send(payload)).status).toBe(404);
    expect((await request(app).delete('/api/products/' + product.product_id)).status).toBe(404);
  });
  it('blocks deletion of referenced stock, preserves rows and allows stop selling', async () => {
    const product = await create();
    const branch = (await pool.request().query('SELECT TOP (1) branch_id FROM dbo.BRANCH ORDER BY branch_id')).recordset[0];
    await pool.request().input('product_id', sql.Int, product.product_id).input('branch_id', sql.Int, branch.branch_id)
      .query('UPDATE dbo.STOCK SET quantity=1 WHERE branch_id=@branch_id AND product_id=@product_id');
    const blocked = await request(app).delete('/api/products/' + product.product_id);
    expect(blocked.status).toBe(409); expect(blocked.body.message).toContain('Ngừng bán');
    expect((await request(app).get('/api/products/' + product.product_id)).status).toBe(200);
    const stopped = await request(app).put('/api/products/' + product.product_id).send({ ...payload, status: 'Ngừng bán' });
    expect(stopped.status).toBe(200); expect(stopped.body.status).toBe('Ngừng bán');
    const stock = await pool.request().input('id', sql.Int, product.product_id).query('SELECT quantity FROM dbo.STOCK WHERE product_id = @id');
    expect(stock.recordset.length).toBeGreaterThan(0);
    expect(stock.recordset.some(row => row.quantity === 1)).toBe(true);
  });
  it('initializes one real zero-stock row per branch without creating a receipt', async () => {
    const product = await create();
    const fresh = await request(app).get('/api/products?branch_id=1');
    expect(fresh.status).toBe(200);
    const row = fresh.body.find((item) => item.product_id === product.product_id);
    const branches = (await pool.request().query('SELECT COUNT(*) AS total FROM dbo.BRANCH')).recordset[0].total;
    expect(row.stock_quantity).toBe(0);
    expect(row.stock_count).toBe(branches);
    expect(row.stock_quantity_total).toBe(0);
    const initial = await pool.request().input('id', sql.Int, product.product_id)
      .query('SELECT branch_id,quantity FROM dbo.STOCK WHERE product_id=@id; SELECT receipt_id FROM dbo.STOCK_RECEIPT_LINE WHERE product_id=@id;');
    expect(initial.recordsets[0]).toHaveLength(branches);
    expect(initial.recordsets[0].every(item => item.quantity === 0)).toBe(true);
    expect(initial.recordsets[1]).toHaveLength(0);
    const branch = (await pool.request().query('SELECT TOP (1) branch_id FROM dbo.BRANCH ORDER BY branch_id')).recordset[0];
    await pool.request().input('product_id', sql.Int, product.product_id).input('branch_id', sql.Int, branch.branch_id)
      .query('UPDATE dbo.STOCK SET quantity=7 WHERE branch_id=@branch_id AND product_id=@product_id');
    const stocked = await request(app).get('/api/products?branch_id=' + branch.branch_id);
    const updated = stocked.body.find((item) => item.product_id === product.product_id);
    expect(updated.stock_quantity).toBe(7); expect(updated.stock_count).toBe(branches); expect(updated.stock_quantity_total).toBe(7);
    expect((await request(app).get('/api/products?branch_id=bad')).status).toBe(400);
  });
  it('uploads real image bytes, serves them, and stores the URL in a product', async () => {
    const bytes = await readFile(new URL('../../client/public/images/products/sp03.png', import.meta.url));
    const upload = await request(app).post('/api/products/image').set('Content-Type', 'image/png').send(bytes);
    expect(upload.status).toBe(201);
    expect(upload.body.image_url).toMatch(/^\/uploads\/products\/[a-f0-9-]+\.png$/);
    uploaded.add(upload.body.image_url.split('/').pop());
    const asset = await request(app).get(upload.body.image_url);
    expect(asset.status).toBe(200);
    expect(asset.headers['content-type']).toContain('image/png');
    expect(asset.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.from(asset.body).equals(bytes)).toBe(true);
    const product = await create({ image_url: upload.body.image_url });
    expect((await request(app).get('/api/products/' + product.product_id)).body.image_url).toBe(upload.body.image_url);
  });
  it('rejects fake images, unsupported formats and files larger than 5 MB', async () => {
    expect((await request(app).post('/api/products/image').set('Content-Type', 'image/png').send(Buffer.from('not an actual PNG file'))).status).toBe(415);
    expect((await request(app).post('/api/products/image').set('Content-Type', 'image/svg+xml').send('<svg></svg>')).status).toBe(415);
    expect((await request(app).post('/api/products/image').set('Content-Type', 'image/png').send(Buffer.alloc(5 * 1024 * 1024 + 1))).status).toBe(413);
  });
  it('DB itself rejects invalid data even when bypassing HTTP', async () => {
    const product = await create();
    await expect(pool.request().input('id', sql.Int, product.product_id).query('UPDATE dbo.PRODUCT SET price = 0 WHERE product_id = @id')).rejects.toMatchObject({ number: 547 });
    await expect(pool.request().input('id', sql.Int, product.product_id).query("UPDATE dbo.PRODUCT SET image_url = N'javascript:bad' WHERE product_id = @id")).rejects.toMatchObject({ number: 547 });
  });
});
