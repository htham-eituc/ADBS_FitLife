const express = require('express');
const productController = require('../controllers/productController');
const { validateBody } = require('../middleware/validate');
const { validateProduct } = require('../validators/productValidator');

const router = express.Router();

router.get('/products', productController.getProducts);
router.post('/products', validateBody(validateProduct), productController.createProduct);

module.exports = router;
