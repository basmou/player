export default function manifest() {
  return {
    name: 'Tribune · Combinés foot',
    short_name: 'Tribune',
    description: 'Probabilités, combinés et suivi de tes paris foot.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#060a1a',
    theme_color: '#060a1a',
    lang: 'fr',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
