const express = require('express');
const productController = require('../controllers/productController');
const { validateBody } = require('../middleware/validate');
const {
  validateProduct,
  validateProductId,
  validateProductBranchId,
} = require('../validators/productValidator');
const { MAX_IMAGE_BYTES } = require('../config/storage');
const AppError = require('../errors/AppError');

const router = express.Router();

router.param('productId', (req, res, next, value) => {
  const result = validateProductId(value);
  if (result.error) {
    return next(new AppError(400, result.error));
  }

  req.productId = result.value;
  return next();
});

function validateProductBranchQuery(req, res, next) {
  const result = validateProductBranchId(req.query.branch_id);
  if (result.error) {
    return next(new AppError(400, result.error));
  }

  req.branchId = result.value;
  return next();
}

// File bytes are sent directly, not as JSON or a multipart form.
router.post('/products/image', express.raw({
  type: ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'],
  limit: MAX_IMAGE_BYTES,
}), productController.uploadProductImage);

router.get('/products', validateProductBranchQuery, productController.getProducts);
router.get('/products/:productId', productController.getProduct);
router.post('/products', validateBody(validateProduct), productController.createProduct);
router.put('/products/:productId', validateBody(validateProduct), productController.updateProduct);
router.delete('/products/:productId', productController.deleteProduct);

module.exports = router;
