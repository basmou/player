import './globals.css';
import Link from 'next/link';
import Nav, { TabBar } from './Nav.js';
import Coupon from './Coupon.js';
import { Store } from './store.js';
import { GlassFx } from './fx.js';
import localFont from 'next/font/local';

const inter = localFont({ src: './fonts/Inter.woff2', variable: '--font-inter', weight: '400 800', display: 'swap' });

export const metadata = {
  title: 'Tribune · Analyse et combinés football',
  description: 'Aide à la décision pour les paris football : probabilités, combinés, simulateur, value bets et suivi de tes paris.',
  appleWebApp: { capable: true, title: 'Tribune', statusBarStyle: 'black-translucent' },
  icons: { apple: '/apple-touch-icon.png' },
};

export const viewport = { themeColor: '#060a1a', viewportFit: 'cover' };

function Logo() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="logo">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7cf5c4" /><stop offset="1" stopColor="#38bdf8" /></linearGradient>
      </defs>
      <circle cx="16" cy="16" r="14" fill="url(#lg)" />
      <path d="M16 9.5l5.2 3.8-2 6.1h-6.4l-2-6.1z" fill="#06101f" />
      <path d="M16 2v7.5M21.2 13.3l6.6-2.6M19.2 19.4l4.4 6.1M12.8 19.4l-4.4 6.1M10.8 13.3l-6.6-2.6" stroke="#06101f" strokeWidth="1.4" />
    </svg>
  );
}

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={inter.variable}>
      <body>
        <div className="bg" aria-hidden="true"><i className="b1" /><i className="b2" /><i className="b3" /><i className="b4" /></div>
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
          <filter id="lens" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="3" result="n" />
            <feGaussianBlur in="n" stdDeviation="2" result="nb" />
            <feDisplacementMap in="SourceGraphic" in2="nb" scale="38" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
        <Store>
          <GlassFx />
          <header className="top">
            <div className="top-in glass">
              <Link href="/" className="brand">
                <Logo />
                <b>Tribune</b>
              </Link>
              <Nav />
              <span className="top-tag">Conseils · aucun pari pris</span>
            </div>
          </header>
          <div className="shell">
            <main className="content">{children}</main>
            <Coupon />
          </div>
          <footer className="foot">
            <p><b>Aucune analyse ne garantit un gain.</b> Les pourcentages sont des estimations : un combiné à 40 % perd 6 fois sur 10. Ne mise que ce que tu peux te permettre de perdre.</p>
            <p>Jeu interdit aux mineurs. Joueurs Info Service : 09 74 75 13 13 (appel non surtaxé). Données : The Odds API, API-Football.</p>
          </footer>
          <TabBar />
        </Store>
      </body>
    </html>
  );
}
