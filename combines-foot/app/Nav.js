'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { couponTotals, useStore } from './store.js';

const I = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  cards: <><rect x="6" y="3" width="13" height="17" rx="2.5" /><path d="M3 7v12a2 2 0 0 0 2 2h10" /></>,
  value: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  wallet: <><rect x="3" y="6" width="18" height="14" rx="2.5" /><path d="M3 10h18M16 15h2" /></>,
  history: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5" />,
  ticket: <><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" /><path d="M10 5v12" strokeDasharray="2 2" /></>,
};
export const Icon = ({ n }) => <svg viewBox="0 0 24 24" className="ico" aria-hidden="true">{I[n]}</svg>;

const LINKS = [
  { href: '/', label: 'Studio', icon: 'home' },
  { href: '/matchs', label: 'Matchs', icon: 'list', also: '/match/' },
  { href: '/explorer', label: 'Explorer', icon: 'cards' },
  { href: '/value', label: 'Value', icon: 'value' },
  { href: '/mes-paris', label: 'Mes paris', icon: 'wallet' },
  { href: '/historique', label: 'Historique', icon: 'history' },
  { href: '/methode', label: 'Méthode', icon: 'book' },
];

const isOn = (path, l) => (l.href === '/' ? path === '/' : path.startsWith(l.href) || (l.also && path.startsWith(l.also)));

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Navigation principale">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={isOn(path, l) ? 'on' : ''} aria-current={isOn(path, l) ? 'page' : undefined}>{l.label}</Link>
      ))}
    </nav>
  );
}

// Barre d'onglets flottante (téléphone)
export function TabBar() {
  const path = usePathname();
  const s = useStore();
  const t = couponTotals(s.items, s.stake);
  const tabs = [LINKS[0], LINKS[1], LINKS[2], LINKS[4]];
  return (
    <nav className="tabbar glass" aria-label="Navigation">
      {tabs.map((l) => (
        <Link key={l.href} href={l.href} className={isOn(path, l) ? 'on' : ''}><Icon n={l.icon} /><span>{l.label}</span></Link>
      ))}
      <button className={`tb-coupon ${t.n ? 'has' : ''}`} onClick={() => s.setOpen(true)}>
        <Icon n="ticket" />
        <span>{t.n ? num2(t.odds) : 'Coupon'}</span>
        {t.n > 0 && <em>{t.n}</em>}
      </button>
    </nav>
  );
}
const num2 = (x) => x.toFixed(2).replace('.', ',');
