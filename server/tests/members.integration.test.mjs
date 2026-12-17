import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomInt, randomUUID } from 'node:crypto';
import request from 'supertest';

const require = createRequire(import.meta.url);
const requested = process.env.npm_lifecycle_event === 'test:members:db';
if (requested) {
  require('dotenv').config({ path: fileURLToPath(new URL('../.env.product-test', import.meta.url)), quiet: true });
  if (process.env.DB_NAME !== 'fitline_hub_test') throw new Error('Member tests require fitline_hub_test.');
}

describe.runIf(requested)('Member demo section 8 steps 4-6: API to SQL Server', () => {
  let app, pool, sql, first, second;
  const created = new Set();
  const prefix = 'MEMBER-TEST-' + randomUUID().slice(0, 8);
  const input = () => {
    const digits = String(randomInt(100000000, 1000000000));
    return { full_name: prefix, phone: '0' + digits, email: prefix + '-' + digits + '@example.test',
      national_id: '888' + digits, gender: 'Khác', dob: '2000-01-01' };
  };
  const post = async body => {
    const r = await request(app).post('/api/members').send(body);
    if (r.status === 201) created.add(r.body.member_id);
    return r;
  };
  const editable = member => Object.fromEntries(['full_name', 'phone', 'email', 'national_id', 'gender', 'dob'].map(key => [key, member[key]]));
  const countFixtures = async () => (await pool.request().input('prefix', sql.NVarChar(150), prefix + '%')
    .query('SELECT COUNT(*) AS total FROM dbo.MEMBER WHERE full_name LIKE @prefix;')).recordset[0].total;
  beforeAll(async () => {
    app = require('../src/app');
    const db = require('../src/config/database'); pool = await db.poolPromise; sql = db.sql;
    const a = await post(input()); expect(a.status, a.body.message).toBe(201); first = a.body;
    const b = await post(input()); expect(b.status, b.body.message).toBe(201); second = b.body;
  });
  afterAll(async () => {
    try {
      for (const id of created) expect((await request(app).delete('/api/members/' + id)).status).toBe(204);
    } finally { if (pool) await pool.close(); }
  });
  it.each(['phone', 'email', 'national_id'])('step 4: rejects duplicate %s without creating a member', async field => {
    const before = await countFixtures();
    const response = await post({ ...input(), [field]: first[field] });
    expect(response.status, response.body.message).toBe(409); expect(response.body.message).toBeTruthy();
    expect(await countFixtures()).toBe(before);
    const existing = await request(app).get('/api/members/' + first.member_id);
    expect(existing.body.card_code).toBe(first.card_code);
  });
  it.each(['full_name', 'phone', 'email', 'national_id', 'gender', 'dob'])('step 5: rejects blank required %s', async field => {
    const before = await countFixtures();
    const response = await post({ ...input(), [field]: '' });
    expect(response.status).toBe(400); expect(response.body.message).toBeTruthy();
    expect(await countFixtures()).toBe(before);
  });
  it.each(['full_name', 'phone', 'email', 'national_id', 'gender', 'dob'])('step 5: rejects omitted required %s', async field => {
    const body = input(); delete body[field];
    const before = await countFixtures();
    const response = await post(body);
    expect(response.status).toBe(400); expect(response.body.message).toBeTruthy();
    expect(await countFixtures()).toBe(before);
  });
  it('step 5: rejects an invalid email and a member under 16', async () => {
    const dob = new Date(); dob.setFullYear(dob.getFullYear() - 15);
    const underage = [dob.getFullYear(), String(dob.getMonth()+1).padStart(2,'0'), String(dob.getDate()).padStart(2,'0')].join('-');
    const before = await countFixtures();
    for (const patch of [{ email: 'invalid-email' }, { dob: underage }]) {
      const r = await post({ ...input(), ...patch });
      expect(r.status).toBe(400); expect(r.body.message).toBeTruthy();
    }
    expect(await countFixtures()).toBe(before);
  });
  it('step 6: persists an edit across reload without changing member ID, card or registration date', async () => {
    const body = { ...editable(first), full_name: prefix + ' đã sửa', gender: 'Nữ' };
    const response = await request(app).put('/api/members/' + first.member_id).send(body);
    expect(response.status, response.body.message).toBe(200);
    for (let reload = 0; reload < 2; reload++) {
      const r = await request(app).get('/api/members/' + first.member_id);
      expect(r.status).toBe(200); expect(r.body.full_name).toBe(body.full_name); expect(r.body.gender).toBe('Nữ');
      expect(r.body.member_id).toBe(first.member_id); expect(r.body.card_code).toBe(first.card_code); expect(r.body.reg_date).toBe(first.reg_date);
    }
    const db = await pool.request().input('id', sql.Int, first.member_id)
      .query('SELECT member_id,full_name,card_code FROM dbo.MEMBER WHERE member_id=@id;');
    expect(db.recordset[0]).toMatchObject({ member_id: first.member_id, full_name: body.full_name, card_code: first.card_code });
  });
  it.each(['phone', 'email', 'national_id'])('step 6: rejects duplicate %s when editing and keeps the saved profile', async field => {
    const before = (await request(app).get('/api/members/' + first.member_id)).body;
    const response = await request(app).put('/api/members/' + first.member_id).send({ ...editable(before), [field]: second[field] });
    expect(response.status).toBe(409);
    const after = (await request(app).get('/api/members/' + first.member_id)).body;
    expect(editable(after)).toEqual(editable(before)); expect(after.card_code).toBe(before.card_code);
  });
});
