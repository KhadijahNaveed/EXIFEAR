// Shared navigation link definitions — used by both BottomNav and SideNav

export interface NavLink {
  to: string;
  label: string;
  /** Short label for BottomNav where space is limited */
  shortLabel: string;
}

export const NAV_LINKS: NavLink[] = [
  { to: '/ghost-speaks', label: 'Ghost Speaks', shortLabel: 'Ghost' },
  { to: '/map', label: 'Map', shortLabel: 'Map' },
  { to: '/photos', label: 'Photo Grid', shortLabel: 'Photos' },
  { to: '/blind-ghost', label: 'Blind Ghost', shortLabel: 'Blind' },
  { to: '/prevention', label: 'Prevention Guide', shortLabel: 'Guide' },
];
