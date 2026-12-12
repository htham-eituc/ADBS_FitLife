const express = require('express');
const catalogController = require('../controllers/catalogController');
const catalogValidator = require('../validators/catalogRules');
const { validateBody } = require('../middleware/validate');
const AppError = require('../errors/AppError');

const {MAX_IMAGE_BYTES}=require('../config/storage');
const router = express.Router();

function validateCatalogParameter(req, res, next, value, name) {
  const result = name === 'code'
    ? catalogValidator.validatePlanCode(value)
    : catalogValidator.validateCatalogId(value);
  if (result.error) {
    return next(new AppError(400, result.error));
  }

  req.resourceId = result.value;
  return next();
}

router.param('id', validateCatalogParameter);
router.param('code', validateCatalogParameter);

router.get('/branch-catalog',catalogController.getBranchCatalog);
router.post('/services/image',express.raw({type:['image/jpeg','image/png','image/webp','application/octet-stream'],limit:MAX_IMAGE_BYTES}),catalogController.uploadServiceImage);

router.get('/services', catalogController.getServices);
router.get('/services/:id', catalogController.getService);
router.post('/services', validateBody(catalogValidator.service), catalogController.createService);
router.put('/services/:id', validateBody(catalogValidator.service), catalogController.updateService);
router.delete('/services/:id', catalogController.deleteService);

router.get('/service-plans', catalogController.getPlans);
router.get('/service-plans/:code', catalogController.getPlan);
router.post('/service-plans', validateBody(catalogValidator.plan), catalogController.createPlan);
router.put('/service-plans/:code', validateBody(catalogValidator.plan), catalogController.updatePlan);
router.delete('/service-plans/:code', catalogController.deletePlan);

router.get('/amenities', catalogController.getAmenities);
router.get('/amenities/:id', catalogController.getAmenity);
router.post('/amenities', validateBody(catalogValidator.amenity), catalogController.createAmenity);
router.put('/amenities/:id', validateBody(catalogValidator.amenity), catalogController.updateAmenity);
router.delete('/amenities/:id', catalogController.deleteAmenity);

module.exports = router;
