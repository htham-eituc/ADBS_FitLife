import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const rules = require('../src/validators/catalogRules');

describe('Catalog validation', () => {
  it.each([1, 2, 3, 6, 12, 18])('accepts a PT duration of %i months allowed by the database', months => {
    expect(rules.planType('PT', {duration_months: months, session_count: 10}).error).toBeNull();
  });
  it.each([0, -1, 1.5, null])('rejects invalid PT duration %s', months => {
    expect(rules.planType('PT', {duration_months: months, session_count: 10}).error).toBeTruthy();
  });
  it('preserves different term-plan and Spa domains', () => {
    expect(rules.planType('Gym', {duration_months: 2, session_count: null}).error).toBeTruthy();
    expect(rules.planType('Gym', {duration_months: 3, session_count: null}).error).toBeNull();
    expect(rules.planType('Spa', {duration_months: null, session_count: null}).error).toBeNull();
    expect(rules.planType('Spa', {duration_months: 1, session_count: null}).error).toBeTruthy();
  });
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
