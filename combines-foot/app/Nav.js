'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Combiné' },
  { href: '/matchs', label: 'Matchs' },
  { href: '/historique', label: 'Historique' },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Navigation principale">
      {LINKS.map((l) => {
        const active = l.href === '/' ? path === '/' : path.startsWith(l.href) || (l.href === '/matchs' && path.startsWith('/match/'));
        return (
          <Link key={l.href} href={l.href} className={active ? 'on' : ''} aria-current={active ? 'page' : undefined}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
