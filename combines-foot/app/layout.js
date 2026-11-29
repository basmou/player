import './globals.css';
import Link from 'next/link';
import Nav from './Nav.js';

export const metadata = {
  title: 'Combinés du jour',
  description: "Aide à la décision pour les paris football : combinés du jour calculés à partir des cotes et des statistiques.",
};

export const viewport = { themeColor: '#070b16' };

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <div className="wrap">
          <header className="top">
            <Link href="/" className="brand">
              <span className="logo" aria-hidden="true">
                <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path d="M12 7l4 3-1.5 4.5h-5L8 10z" /></svg>
              </span>
              <span className="title">Combinés du jour</span>
            </Link>
            <Nav />
          </header>
          {children}
          <footer className="foot">
            <p><strong>Aucune analyse ne garantit un gain.</strong> Les pourcentages sont des estimations : un combiné à 40 % perd 6 fois sur 10. Ne mise que ce que tu peux perdre. Jeu interdit aux mineurs. Joueurs Info Service : 09 74 75 13 13.</p>
          </footer>
        </div>
      </body>
    </html>
  );
}
