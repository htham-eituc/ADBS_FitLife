import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import request from 'supertest';
const require=createRequire(import.meta.url);
const requested=process.env.npm_lifecycle_event==='test:service-images:db';
if(requested){require('dotenv').config({path:fileURLToPath(new URL('../.env.product-test',import.meta.url)),quiet:true});if(process.env.DB_NAME!=='fitline_hub_test')throw Error('Service image tests require fitline_hub_test.');}
describe.runIf(requested)('Service image and member discovery integration',()=>{
 let app,pool,sql,service,originalImage,branchId,amenityId;
 const uploaded=new Set();
 const prefix='SERVICE-DISCOVERY-'+randomUUID().slice(0,8);
 const payload=(item,image_url)=>({name:item.name,description:item.description,image_url,branch_ids:item.branch_ids});
 beforeAll(async()=>{
  app=require('../src/app');const database=require('../src/config/database');pool=await database.poolPromise;sql=database.sql;
  const list=await request(app).get('/api/services');expect(list.status).toBe(200);service=list.body.find(item=>item.name==='Gym');expect(service).toBeTruthy();originalImage=service.image_url;
  let response=await request(app).post('/api/amenities').send({name:prefix,description:'Demo discovery',branches:[]});expect(response.status).toBe(201);amenityId=response.body.amenity_id;
  response=await request(app).post('/api/branches').send({name:prefix,street:'Test Street',ward:'Test Ward',city:'Test City',open_time:'06:00',close_time:'22:00',capacity:10,status:'Tạm đóng',phones:[],service_ids:[service.service_id],amenities:[{amenity_id:amenityId,quantity:3}]});expect(response.status,response.body.message).toBe(201);branchId=response.body.branch_id;
 },15000);
 afterAll(async()=>{
  try{
   if(branchId)expect((await request(app).delete('/api/branches/'+branchId)).status).toBe(204);
   if(amenityId)expect((await request(app).delete('/api/amenities/'+amenityId)).status).toBe(204);
   if(service){const fresh=await request(app).get('/api/services/'+service.service_id);expect((await request(app).put('/api/services/'+service.service_id).send(payload(fresh.body,originalImage))).status).toBe(200);}
   const {SERVICE_IMAGE_DIRECTORY}=require('../src/config/storage');for(const filename of uploaded)await unlink(path.join(SERVICE_IMAGE_DIRECTORY,filename));
  }finally{if(pool)await pool.close();}
 },15000);
 it('uploads real image bytes, serves the image, saves its URL and returns it to members',async()=>{
  const bytes=await readFile(new URL('../../client/public/images/packages/gym.jpg',import.meta.url));
  const upload=await request(app).post('/api/services/image').set('Content-Type','image/jpeg').send(bytes);expect(upload.status,upload.body.message).toBe(201);expect(upload.body.image_url).toMatch(/^\/uploads\/services\/[a-f0-9-]+\.jpg$/);uploaded.add(upload.body.image_url.split('/').pop());
  const asset=await request(app).get(upload.body.image_url);expect(asset.status).toBe(200);expect(asset.headers['content-type']).toContain('image/jpeg');expect(asset.body.equals(bytes)).toBe(true);
  const fresh=(await request(app).get('/api/services/'+service.service_id)).body;
  const saved=await request(app).put('/api/services/'+service.service_id).send(payload(fresh,upload.body.image_url));expect(saved.status,saved.body.message).toBe(200);
  const persisted=await pool.request().input('id',sql.Int,service.service_id).query('SELECT image_url FROM dbo.SERVICE WHERE service_id=@id;');expect(persisted.recordset[0].image_url).toBe(upload.body.image_url);
  const catalog=await request(app).get('/api/branch-catalog');expect(catalog.status).toBe(200);expect(catalog.body.services.find(item=>item.service_id===service.service_id).image_url).toBe(upload.body.image_url);
 });
 it('rejects fake images and images larger than 5 MB',async()=>{
  expect((await request(app).post('/api/services/image').set('Content-Type','image/jpeg').send(Buffer.from('this is not a JPEG image'))).status).toBe(415);
  expect((await request(app).post('/api/services/image').set('Content-Type','image/png').send(Buffer.alloc(5*1024*1024+1))).status).toBe(413);
 });
 it('returns only public branch/service/amenity fields and actual branch quantities',async()=>{
  const response=await request(app).get('/api/branch-catalog');expect(response.status).toBe(200);
  const catalog=response.body;
  expect(Object.keys(catalog).sort()).toEqual(['amenities','branches','services']);
  const branch=catalog.branches.find(item=>item.branch_id===branchId);expect(branch.status).toBe('Tạm đóng');expect(branch.phones).toEqual([]);
  expect(branch).not.toHaveProperty('manager_count');expect(branch).not.toHaveProperty('assigned_staff_count');
  const row=catalog.services.find(item=>item.service_id===service.service_id);expect(row.branch_ids).toContain(branchId);expect(row).not.toHaveProperty('active_member_count');expect(row).not.toHaveProperty('plan_count');
  expect(catalog.amenities.find(item=>item.amenity_id===amenityId).branches).toContainEqual({branch_id:branchId,quantity:3});
 });
 it('reflects assignment changes without caching stale amenities or services',async()=>{
  const detail=(await request(app).get('/api/branches/'+branchId)).body;
  const input={name:detail.name,street:detail.street,ward:detail.ward,city:detail.city,open_time:detail.open_time,close_time:detail.close_time,capacity:detail.capacity,status:detail.status,phones:detail.phones,service_ids:[],amenities:[],confirm_service_removal:true};
  const updated=await request(app).put('/api/branches/'+branchId).send(input);expect(updated.status,updated.body.message).toBe(200);
  const catalog=(await request(app).get('/api/branch-catalog')).body;
  expect(catalog.services.find(item=>item.service_id===service.service_id)?.branch_ids??[]).not.toContain(branchId);
  expect(catalog.amenities.some(item=>item.amenity_id===amenityId)).toBe(false);
 });
 it('supports removing an image URL without replacing it with a hidden frontend fallback',async()=>{
  const fresh=(await request(app).get('/api/services/'+service.service_id)).body;
  expect((await request(app).put('/api/services/'+service.service_id).send(payload(fresh,null))).status).toBe(200);
  expect((await request(app).get('/api/branch-catalog')).body.services.find(item=>item.service_id===service.service_id).image_url).toBeNull();
 });
});
