'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Tableau de bord' },
  { href: '/matchs', label: 'Matchs', also: '/match/' },
  { href: '/value', label: 'Value bets' },
  { href: '/mes-paris', label: 'Mes paris' },
  { href: '/historique', label: 'Historique' },
  { href: '/methode', label: 'Méthode' },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Navigation principale">
      {LINKS.map((l) => {
        const active = l.href === '/' ? path === '/' : path.startsWith(l.href) || (l.also && path.startsWith(l.also));
        return (
          <Link key={l.href} href={l.href} className={active ? 'on' : ''} aria-current={active ? 'page' : undefined}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
