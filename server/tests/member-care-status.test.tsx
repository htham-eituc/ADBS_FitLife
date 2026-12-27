import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/hooks/use-resource', () => ({ useResource: (url: string) => ({
  data: url === '/members' ? [
    {member_id: 1, full_name: 'DB expiring member', phone: '0900000001', next_end_date: '2099-01-12', status: 'Sắp hết hạn'},
    {member_id: 2, full_name: 'DB active member', phone: '0900000002', next_end_date: '2026-01-01', status: 'Còn hiệu lực'},
  ] : [], loading: false, error: '', reload: () => {},
}) }));
import MemberCare from '@/pages/front-desk/MemberCare';

describe('Member care database status', () => {
  it('uses the status returned by DB rather than browser-date expiry arithmetic', () => {
    const html = renderToStaticMarkup(<MemberCare />);
    expect(html).toContain('DB expiring member');
    expect(html).not.toContain('DB active member');
    expect(html).toContain('Dưới 14 ngày');
    expect(html).toContain('readOnly');
  });
});
