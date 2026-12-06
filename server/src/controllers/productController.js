const productService = require('../services/productService');

async function getProducts(req, res) {
  const products = await productService.getProducts();
  return res.json(products);
}

async function createProduct(req, res) {
  const product = await productService.createProduct(req.body);
  return res.status(201).json(product);
}

module.exports = { getProducts, createProduct };
