import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { validateReceipt, validateStockAdjustment } = require('../src/validators/inventoryValidator');
const receipt = {
  branch_id: 1,
  staff_id: 1,
  lines: [{ product_id: 1, quantity: 2, import_price: 1000 }],
};

describe('Inventory validation', () => {
  it('accepts a complete receipt and rejects duplicate products', () => {
    expect(validateReceipt(receipt).error).toBeNull();
    expect(validateReceipt({ ...receipt, lines: [...receipt.lines, ...receipt.lines] }).error).toBeTruthy();
  });

  it.each([0, -1, 1.5, 2147483648])('rejects invalid receipt quantity %s', (quantity) => {
    const lines = [{ ...receipt.lines[0], quantity }];
    expect(validateReceipt({ ...receipt, lines }).error).toBeTruthy();
  });

  it('requires branch/staff and rejects invalid prices', () => {
    expect(validateReceipt({ ...receipt, branch_id: 0 }).error).toBeTruthy();
    expect(validateReceipt({ ...receipt, staff_id: 0 }).error).toBeTruthy();
    const lines = [{ ...receipt.lines[0], import_price: 0 }];
    expect(validateReceipt({ ...receipt, lines }).error).toBeTruthy();
  });

  it('requires nonnegative quantities for stock adjustment', () => {
    const adjustment = { quantity: 0, expected_quantity: 2 };
    expect(validateStockAdjustment(adjustment).error).toBeNull();
    expect(validateStockAdjustment({ ...adjustment, quantity: -1 }).error).toBeTruthy();
  });
});
