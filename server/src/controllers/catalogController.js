const serviceImageService = require('../services/serviceImageService');
const catalogService = require('../services/catalogService');

async function uploadServiceImage(req,res) {
  return res.status(201).json(await serviceImageService.uploadServiceImage(req.body));
}

async function getBranchCatalog(req,res) {
  return res.json(await catalogService.getBranchCatalog());
}

async function getServices(req, res) {
  const data = await catalogService.getServices();
  return res.json(data);
}

async function getService(req, res) {
  const data = await catalogService.getService(req.resourceId);
  return res.json(data);
}

async function createService(req, res) {
  const data = await catalogService.saveService(null, req.body);
  return res.status(201).json(data);
}

async function updateService(req, res) {
  const data = await catalogService.saveService(req.resourceId, req.body);
  return res.json(data);
}

async function deleteService(req, res) {
  await catalogService.deleteService(req.resourceId);
  return res.status(204).end();
}

async function getPlans(req, res) {
  const data = await catalogService.getPlans();
  return res.json(data);
}

async function getPlan(req, res) {
  const data = await catalogService.getPlan(req.resourceId);
  return res.json(data);
}

async function createPlan(req, res) {
  const data = await catalogService.savePlan(null, req.body);
  return res.status(201).json(data);
}

async function updatePlan(req, res) {
  const data = await catalogService.savePlan(req.resourceId, req.body);
  return res.json(data);
}

async function deletePlan(req, res) {
  await catalogService.deletePlan(req.resourceId);
  return res.status(204).end();
}

async function getAmenities(req, res) {
  const data = await catalogService.getAmenities();
  return res.json(data);
}

async function getAmenity(req, res) {
  const data = await catalogService.getAmenity(req.resourceId);
  return res.json(data);
}

async function createAmenity(req, res) {
  const data = await catalogService.saveAmenity(null, req.body);
  return res.status(201).json(data);
}

async function updateAmenity(req, res) {
  const data = await catalogService.saveAmenity(req.resourceId, req.body);
  return res.json(data);
}

async function deleteAmenity(req, res) {
  await catalogService.deleteAmenity(req.resourceId);
  return res.status(204).end();
}

module.exports = {
  getBranchCatalog,
  uploadServiceImage,
  getServices,
  getService,
  createService,
  updateService,
  deleteService,
  getPlans,
  getPlan,
  createPlan,
  updatePlan,
  deletePlan,
  getAmenities,
  getAmenity,
  createAmenity,
  updateAmenity,
  deleteAmenity,
};
