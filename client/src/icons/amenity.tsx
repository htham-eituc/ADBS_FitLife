import type { IconProps } from './types';

export function AmenityIcon({ name, ...props }: IconProps & { name: string }) {
  const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
  const kind = /nuoc|water|bottle/.test(normalized) ? 'bottle'
    : /tu do|locker/.test(normalized) ? 'locker'
    : /thay do|changing/.test(normalized) ? 'changing'
    : /phong tam|shower/.test(normalized) ? 'shower'
    : /giu xe|dau xe|parking/.test(normalized) ? 'parking'
    : /wi[ -]?fi|internet/.test(normalized) ? 'wifi'
    : /khan|towel/.test(normalized) ? 'towel'
    : /xong hoi|sauna|steam/.test(normalized) ? 'sauna'
    : /nghi ngoi|lounge|rest/.test(normalized) ? 'lounge'
    : /can do|can nang|scale/.test(normalized) ? 'scale' : 'generic';
  const shapes = {
    bottle: <><path d="M9 3h6v3l2 3v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9l2-3V3ZM9 6h6M7 12h10M7 17h10M10 1h4"/></>,
    locker: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 6h6M9 9h6M15 13v3M5 18h14"/></>,
    changing: <><path d="m8 3 4 2 4-2 5 4-3 4-2-1v11H8V10l-2 1-3-4 5-4Z"/><path d="M9 4a3 3 0 0 0 6 0"/></>,
    shower: <><path d="M5 21V6a3 3 0 0 1 6 0v2M8 10l2-2h3l3 3-2 2-6-3ZM10 15l-1 2M14 16l-1 2M18 15l-1 2M17 20l-1 1"/></>,
    parking: <><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/></>,
    wifi: <><path d="M3 8a15 15 0 0 1 18 0M6 12a10 10 0 0 1 12 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="20" r=".8" fill="currentColor" stroke="none"/></>,
    towel: <><path d="M7 3h10a3 3 0 0 1 3 3v15H7V6a3 3 0 0 0-6 0v3h6M10 17h7M10 19h7"/><path d="M4 3h3"/></>,
    sauna: <><path d="M7 3c-3 3 3 4 0 7M12 2c-3 3 3 4 0 7M17 3c-3 3 3 4 0 7M4 14h16v4H4zM6 18v3M18 18v3"/></>,
    lounge: <><path d="M6 11V8a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3M5 11a2 2 0 0 0-2 2v6h18v-6a2 2 0 0 0-4 0v2H7v-2a2 2 0 0 0-2-2ZM5 19v2M19 19v2"/></>,
    scale: <><rect x="4" y="3" width="16" height="18" rx="4"/><path d="M8 10a4 4 0 0 1 8 0M12 10l2-3M8 17h8"/></>,
    generic: <><path d="m12 3 3 6 6 3-6 3-3 6-3-6-6-3 6-3 3-6Z"/></>,
  };
  return <svg data-slot="icon" data-amenity-icon={kind} aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" {...props}>{shapes[kind]}</svg>;
}
