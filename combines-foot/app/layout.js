import './globals.css';

export const metadata = {
  title: 'Combinés du jour',
  description: "Aide à la décision pour les paris football : combinés du jour calculés à partir des cotes et des statistiques.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
