import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { validateProduct, validateProductId } = require('../src/validators/productValidator');
const valid = { name: 'Bình nước', category: 'Phụ kiện', price: 150000, status: 'Đang bán', image_url: null };

describe('Product request validation', () => {
  it.each([null, undefined, [], 'text', 4])('rejects non-object body %s', (body) => expect(validateProduct(body).error).toBeTruthy());
  it('accepts a complete product without a caller-supplied ID', () => expect(validateProduct(valid).error).toBeNull());
  it('rejects caller-supplied ID and unknown fields', () => {
    expect(validateProduct({ ...valid, product_id: 12 }).error).toBeTruthy();
    expect(validateProduct({ ...valid, stock: 10 }).error).toBeTruthy();
  });
  it.each([0, -1, NaN, Infinity, '100', 0.001, 1.234, 1e17])('rejects invalid price %s', (price) => expect(validateProduct({ ...valid, price }).error).toBeTruthy());
  it.each([0.01, 0.29, 12.34, 150000])('accepts exact two-decimal money %s', (price) => expect(validateProduct({ ...valid, price }).error).toBeNull());
  it.each(['', ' ', 'a'.repeat(151)])('rejects invalid name', (name) => expect(validateProduct({ ...valid, name }).error).toBeTruthy());
  it('requires category and a recognized status', () => {
    expect(validateProduct({ ...valid, category: '  ' }).error).toBeTruthy();
    expect(validateProduct({ ...valid, status: 'Unknown' }).error).toBeTruthy();
  });
  it.each([null, '', '/images/water.jpg', 'https://example.com/water.png', 'http://localhost:5173/image.png'])('accepts supported image %s', (image_url) => expect(validateProduct({ ...valid, image_url }).error).toBeNull());
  it.each(['javascript:alert(1)', '//example.com/a', 'data:image/png;base64,a', 'https://example.com/a b', 'https://', 'https://user:pass@example.com/a', '/images/a\nb', '/images/a\\b', 'https://example.com/' + 'a'.repeat(2048)])('rejects unsupported image', (image_url) => expect(validateProduct({ ...valid, image_url }).error).toBeTruthy());
  it.each(['0', '-1', '1.5', '1e2', '2147483648', 'abc', '01', '1 OR 1=1'])('rejects malformed path ID %s', (id) => expect(validateProductId(id).error).toBeTruthy());
  it('parses an integer ID', () => expect(validateProductId('123')).toEqual({ error: null, value: 123 }));
});
