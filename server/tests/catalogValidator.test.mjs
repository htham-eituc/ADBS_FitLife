import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const rules = require('../src/validators/catalogRules');

describe('Catalog validation', () => {
  it('checks service domain and unique branch IDs', () => {
    expect(rules.service({ name: 'Gym', branch_ids: [1, 2] }).error).toBeNull();
    expect(rules.service({ name: 'Pilates', branch_ids: [] }).error).toBeTruthy();
    expect(rules.service({ name: 'Gym', branch_ids: [1, 1] }).error).toBeTruthy();
  });

  it('checks amenity branch quantities', () => {
    const amenity = { name: 'Tủ đồ', branches: [{ branch_id: 1, quantity: 2 }] };
    expect(rules.amenity(amenity).error).toBeNull();
    expect(rules.amenity({ ...amenity, branches: [{ branch_id: 1, quantity: 0 }] }).error).toBeTruthy();
  });
});
