import './globals.css';
import Link from 'next/link';
import Nav from './Nav.js';
import Coupon from './Coupon.js';
import { Store } from './store.js';

export const metadata = {
  title: 'Tribune · Analyse et combinés football',
  description: 'Aide à la décision pour les paris football : probabilités, combinés, value bets et suivi de tes paris.',
};

export const viewport = { themeColor: '#0b1d33' };

function Logo() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="logo">
      <rect width="32" height="32" rx="6" fill="#16a36a" />
      <rect x="6" y="8" width="20" height="16" rx="1.5" fill="none" stroke="#fff" strokeWidth="1.8" />
      <path d="M16 8v16" stroke="#fff" strokeWidth="1.8" />
      <circle cx="16" cy="16" r="3.2" fill="none" stroke="#fff" strokeWidth="1.8" />
    </svg>
  );
}

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <Store>
          <header className="hdr">
            <div className="hdr-in">
              <Link href="/" className="brand">
                <Logo />
                <span className="brand-t"><b>TRIBUNE</b><small>Analyse foot</small></span>
              </Link>
              <Nav />
              <span className="hdr-tag">Conseils uniquement · aucun pari pris</span>
            </div>
          </header>
          <div className="shell">
            <main className="content">{children}</main>
            <Coupon />
          </div>
          <footer className="foot">
            <div className="foot-in">
              <p><b>Aucune analyse ne garantit un gain.</b> Les pourcentages sont des estimations : un combiné à 40 % perd 6 fois sur 10. Ne mise que ce que tu peux te permettre de perdre.</p>
              <p>Jeu interdit aux mineurs. Joueurs Info Service : 09 74 75 13 13 (appel non surtaxé). Données : The Odds API, API-Football.</p>
            </div>
          </footer>
        </Store>
      </body>
    </html>
  );
}
