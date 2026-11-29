// Petits composants et formats partagés par les pages
import Link from 'next/link';

export const BOOKS = { betclic_fr: 'Betclic', unibet_fr: 'Unibet', winamax_fr: 'Winamax', pmu_fr: 'PMU', netbet_fr: 'NetBet' };
export const book = (k) => (k ? BOOKS[k] || k : 'cote estimée');
export const pct = (p) => (p == null ? '–' : `${Math.round(p * 100)} %`);
export const num = (x, d = 2) => x.toFixed(d).replace('.', ',');

export function kickoff(iso) {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

export function longDate(ymd) {
  const s = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'Europe/Paris' }).format(new Date(`${ymd}T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function hue(name) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export function Badge({ name, size }) {
  const initials = name.replace(/[^A-Za-zÀ-ÿ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return <span className={`badge-team ${size || ''}`} style={{ '--h': hue(name) }} aria-hidden="true">{initials || '?'}</span>;
}

export function blended(m, k) {
  const market = m.market?.h2h?.[k]?.fairProb ?? m.market?.totals?.[k]?.fairProb;
  const model = m.model?.[k];
  if (market == null) return model ?? null;
  return model == null ? market : 0.65 * market + 0.35 * model;
}

export function Bar1N2({ m }) {
  if (!m.market?.h2h) return null;
  const p = ['home', 'draw', 'away'].map((k) => blended(m, k));
  return (
    <div className="bar3" aria-label={`1 ${pct(p[0])}, nul ${pct(p[1])}, 2 ${pct(p[2])}`}>
      <span style={{ width: `${p[0] * 100}%` }} className="b-home">{p[0] > 0.12 ? pct(p[0]) : ''}</span>
      <span style={{ width: `${p[1] * 100}%` }} className="b-draw">{p[1] > 0.12 ? pct(p[1]) : ''}</span>
      <span style={{ width: `${p[2] * 100}%` }} className="b-away">{p[2] > 0.12 ? pct(p[2]) : ''}</span>
    </div>
  );
}

export function MatchCard({ m }) {
  return (
    <Link href={`/match/${encodeURIComponent(m.id)}`} className="panel mcard">
      <span className="meta">{m.league} · {kickoff(m.kickoff)}</span>
      <span className="mteams">
        <Badge name={m.home} /> {m.home}
        <em>vs</em>
        {m.away} <Badge name={m.away} />
      </span>
      <Bar1N2 m={m} />
      <span className="odds3">
        {['home', 'draw', 'away'].map((k, i) => (
          <span key={k}><em>{['1', 'N', '2'][i]}</em>{m.market?.h2h?.[k] ? num(m.market.h2h[k].bestOdds) : '–'}</span>
        ))}
      </span>
    </Link>
  );
}

export function Notes({ warnings, mode }) {
  return (
    <>
      {mode === 'demo' && (
        <p className="alert">Mode démo : équipes, cotes et statistiques <strong>fictives</strong>. Ajoute les clés API dans Vercel pour les vraies données.</p>
      )}
      {warnings.map((w) => <p key={w} className="info">{w}</p>)}
    </>
  );
}

// Ce que le navigateur reçoit pour un match
export function slimMatch(m) {
  return {
    id: m.id, league: m.league, kickoff: m.kickoff, home: m.home, away: m.away,
    market: m.market, model: m.model, factors: m.factors, expectedGoals: m.expectedGoals || null,
  };
}
