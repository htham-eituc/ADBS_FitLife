const productImageService = require('../services/productImageService');
const productService = require('../services/productService');

async function getProducts(req, res) {
  const products = await productService.getProducts(req.branchId);
  return res.json(products);
}

async function getProduct(req, res) {
  const product = await productService.getProduct(req.productId);
  return res.json(product);
}

async function createProduct(req, res) {
  const product = await productService.createProduct(req.body);
  return res.status(201).json(product);
}

async function updateProduct(req, res) {
  const product = await productService.updateProduct(req.productId, req.body);
  return res.json(product);
}

async function deleteProduct(req, res) {
  await productService.deleteProduct(req.productId);
  return res.status(204).end();
}

async function uploadProductImage(req, res) {
  const image = await productImageService.uploadProductImage(req.body);
  return res.status(201).json(image);
}

module.exports = {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
};
