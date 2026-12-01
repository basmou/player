'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { couponTotals, useStore } from './store.js';
import { useThumb } from './fx.js';

const I = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  cards: <><rect x="6" y="3" width="13" height="17" rx="2.5" /><path d="M3 7v12a2 2 0 0 0 2 2h10" /></>,
  value: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  wallet: <><rect x="3" y="6" width="18" height="14" rx="2.5" /><path d="M3 10h18M16 15h2" /></>,
  history: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5" />,
  calc: <><rect x="5" y="3" width="14" height="18" rx="2.5" /><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" /></>,
  compare: <path d="M7 4v16M17 4v16M4 8h6M14 14h6" />,
  more: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  ticket: <><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" /><path d="M10 5v12" strokeDasharray="2 2" /></>,
};
export const Icon = ({ n }) => <svg viewBox="0 0 24 24" className="ico" aria-hidden="true">{I[n]}</svg>;

const LINKS = [
  { href: '/', label: 'Studio', icon: 'home' },
  { href: '/matchs', label: 'Matchs', icon: 'list', also: '/match/' },
  { href: '/explorer', label: 'Explorer', icon: 'cards' },
  { href: '/cotes', label: 'Cotes', icon: 'compare' },
  { href: '/value', label: 'Value', icon: 'value' },
  { href: '/outils', label: 'Outils', icon: 'calc' },
  { href: '/mes-paris', label: 'Mes paris', icon: 'wallet' },
  { href: '/historique', label: 'Historique', icon: 'history' },
  { href: '/methode', label: 'Méthode', icon: 'book' },
];

const isOn = (path, l) => (l.href === '/' ? path === '/' : path.startsWith(l.href) || (l.also && path.startsWith(l.also)));

export default function Nav() {
  const path = usePathname();
  const [ref, style, ready] = useThumb('a.on', [path]);
  return (
    <nav ref={ref} style={style} className={`nav ${ready ? 'has-thumb' : ''}`} aria-label="Navigation principale">
      <span className="seg-thumb" aria-hidden="true" />
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={isOn(path, l) ? 'on' : ''} aria-current={isOn(path, l) ? 'page' : undefined}>{l.label}</Link>
      ))}
    </nav>
  );
}

// Barre d'onglets flottante (téléphone) + menu « Plus » + bulle du coupon
export function TabBar() {
  const path = usePathname();
  const s = useStore();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);
  const t = couponTotals(s.items, s.stake);
  const by = Object.fromEntries(LINKS.map((l) => [l.href, l]));
  const tabs = ['/', '/matchs', '/explorer', '/mes-paris'].map((h) => by[h]);
  const extra = ['/cotes', '/value', '/outils', '/historique', '/methode'].map((h) => by[h]);
  const moreOn = extra.some((l) => isOn(path, l));
  const [ref, style, ready] = useThumb('.on', [path, more]);
  return (
    <>
      {t.n > 0 && !s.open && (
        <button className="fab glass" onClick={() => s.setOpen(true)} aria-label="Ouvrir le coupon">
          <Icon n="ticket" /><b>{t.n}</b><span>cote {num2(t.odds)}</span>
        </button>
      )}
      {more && <div className="scrim light" onClick={() => setMore(false)} />}
      <div className={`more-sheet glass ${more ? 'open' : ''}`} aria-hidden={!more}>
        {extra.map((l) => <Link key={l.href} href={l.href} className={isOn(path, l) ? 'on' : ''} tabIndex={more ? 0 : -1}><Icon n={l.icon} />{l.label}</Link>)}
        <button onClick={() => { setMore(false); s.setOpen(true); }} tabIndex={more ? 0 : -1}><Icon n="ticket" />Mon coupon{t.n ? ` (${t.n})` : ''}</button>
      </div>
      <nav ref={ref} style={style} className={`tabbar glass ${ready ? 'has-thumb' : ''}`} aria-label="Navigation">
        <span className="seg-thumb" aria-hidden="true" />
        {tabs.map((l) => (
          <Link key={l.href} href={l.href} className={isOn(path, l) && !more ? 'on' : ''}><Icon n={l.icon} /><span>{l.label}</span></Link>
        ))}
        <button className={more || moreOn ? 'on' : ''} onClick={() => setMore((x) => !x)} aria-expanded={more}><Icon n="more" /><span>Plus</span></button>
      </nav>
    </>
  );
}
const num2 = (x) => x.toFixed(2).replace('.', ',');
