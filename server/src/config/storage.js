const path = require('node:path');

const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');
const PRODUCT_IMAGE_DIRECTORY = path.join(UPLOAD_ROOT, 'products');
const SERVICE_IMAGE_DIRECTORY = path.join(UPLOAD_ROOT, 'services');
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

module.exports = { UPLOAD_ROOT, PRODUCT_IMAGE_DIRECTORY, SERVICE_IMAGE_DIRECTORY, MAX_IMAGE_BYTES };
