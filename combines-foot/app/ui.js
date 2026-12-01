// Petits composants et formats partagés par les pages (serveur et navigateur)

export const BOOKS = { betclic_fr: 'Betclic', unibet_fr: 'Unibet', winamax_fr: 'Winamax', pmu_fr: 'PMU', netbet_fr: 'NetBet' };
export const book = (k) => (k ? BOOKS[k] || k : 'estimée');
export const pct = (p, d = 0) => (p == null ? '–' : `${(p * 100).toFixed(d).replace('.', ',')} %`);
export const num = (x, d = 2) => (x == null ? '–' : x.toFixed(d).replace('.', ','));
export const euro = (x, sign = false) => `${sign && x > 0 ? '+' : ''}${num(x)} €`;
export const oddTxt = (l) => `${l.estimated ? '≈' : ''}${num(l.odds)}`;
export const cote = (t) => num(t, t % 1 ? 1 : 0);

const fmt = (opts) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...opts });
export const hour = (iso) => fmt({ hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const dayShort = (iso) => fmt({ weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso));
export const kickoff = (iso) => `${dayShort(iso)} · ${hour(iso)}`;
export const parisDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(iso));

export function longDate(ymd) {
  const s = fmt({ dateStyle: 'full' }).format(new Date(`${ymd}T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function dayLabel(ymd, today) {
  if (ymd === today) return "Aujourd'hui";
  const t = new Date(`${today}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  if (t.toISOString().slice(0, 10) === ymd) return 'Demain';
  return longDate(ymd);
}

const GRADE_TITLE = {
  A: 'Fiabilité A : sélection très solide',
  B: 'Fiabilité B : solide',
  C: 'Fiabilité C : incertaine',
  D: 'Fiabilité D : risquée',
};
export function Grade({ g }) {
  return <span className={`grade g-${g}`} title={GRADE_TITLE[g]}>{g}</span>;
}

export function ProbBar({ p, tone }) {
  return <span className={`pbar ${tone || ''}`}><span style={{ width: `${Math.max(2, Math.min(100, p * 100))}%` }} /></span>;
}

export function blended(m, k) {
  const market = m.market?.h2h?.[k]?.fairProb ?? m.market?.totals?.[k]?.fairProb;
  const model = m.model?.[k];
  if (market == null) return model ?? null;
  return model == null ? market : 0.65 * market + 0.35 * model;
}

export function Split3({ m }) {
  if (!m.market?.h2h) return null;
  const p = ['home', 'draw', 'away'].map((k) => blended(m, k));
  return (
    <span className="split3" title={`1 : ${pct(p[0])} · N : ${pct(p[1])} · 2 : ${pct(p[2])}`}>
      <span className="s1" style={{ width: `${p[0] * 100}%` }} />
      <span className="sn" style={{ width: `${p[1] * 100}%` }} />
      <span className="s2" style={{ width: `${p[2] * 100}%` }} />
    </span>
  );
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="phead">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="phead-right">{children}</div>}
    </div>
  );
}

export function Notes({ warnings = [], mode }) {
  return (
    <>
      {mode === 'demo' && (
        <div className="notice warn"><strong>Mode démo.</strong> Équipes, cotes et statistiques fictives. Ajoute la clé ODDS_API_KEY dans Vercel pour les vraies données.</div>
      )}
      {warnings.map((w) => <div key={w} className="notice">{w}</div>)}
    </>
  );
}

export function Panel({ title, right, children, className = '', flush }) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <header className="panel-h">
          <h2>{title}</h2>
          {right && <div className="panel-r">{right}</div>}
        </header>
      )}
      <div className={flush ? 'panel-flush' : 'panel-b'}>{children}</div>
    </section>
  );
}

// Ce que le navigateur reçoit pour un match
export function slimMatch(m) {
  return {
    id: m.id, league: m.league, kickoff: m.kickoff, home: m.home, away: m.away,
    market: m.market, model: m.model, factors: m.factors, expectedGoals: m.expectedGoals || null,
    derived: m.derived || null,
  };
}

export function groupLegs(legs) {
  const out = {};
  for (const l of legs) (out[l.matchId] ||= []).push(l);
  return out;
}
