'use client';

import Link from 'next/link';
import { useStore } from './store.js';
import { Grade, Split3, hour, num, pct } from './ui.js';

// Bouton de cote cliquable : ajoute / retire la sélection du coupon
export function OddsButton({ leg, label, wide }) {
  const s = useStore();
  if (!leg) return <span className="odd off">{label && <em>{label}</em>}<b>–</b></span>;
  const on = s?.has(leg);
  return (
    <button
      type="button"
      className={`odd ${on ? 'on' : ''} ${wide ? 'wide' : ''}`}
      onClick={() => s?.toggle(leg)}
      title={`${leg.pick} · ${pct(leg.prob)} estimés${leg.estimated ? ' · cote estimée' : ''}`}
      aria-pressed={on}
    >
      {label && <em>{label}</em>}
      <b>{leg.estimated ? '≈' : ''}{num(leg.odds)}</b>
    </button>
  );
}

const COLS = [['home', '1'], ['draw', 'N'], ['away', '2'], ['over', '+2,5'], ['under', '-2,5']];

// Tableau dense des matchs, groupés par compétition
export function MatchTable({ matches, legsByMatch, groupBy = 'league', showDay }) {
  const groups = new Map();
  for (const m of matches) {
    const k = groupBy === 'league' ? m.league : groupBy;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(m);
  }
  return (
    <div className="mtable">
      <div className="mt-head">
        <span className="c-time">Heure</span>
        <span className="c-match">Match</span>
        <span className="c-prob">1 · N · 2</span>
        {COLS.map(([, l]) => <span key={l} className="c-odd">{l}</span>)}
        <span className="c-best">Meilleur choix</span>
      </div>
      {[...groups].map(([g, list]) => (
        <div key={g} className="mt-group">
          {groupBy === 'league' && <div className="mt-league">{g}<span>{list.length}</span></div>}
          {list.map((m) => {
            const legs = legsByMatch[m.id] || [];
            const by = Object.fromEntries(legs.map((l) => [l.outcome, l]));
            const top = [...legs].sort((a, b) => b.score - a.score)[0];
            return (
              <div key={m.id} className="mt-row">
                <span className="c-time">
                  {showDay && <small>{new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric' }).format(new Date(m.kickoff))}</small>}
                  {hour(m.kickoff)}
                </span>
                <Link href={`/match/${encodeURIComponent(m.id)}`} className="c-match">
                  <span>{m.home}</span>
                  <span>{m.away}</span>
                  {groupBy !== 'league' && <small>{m.league}</small>}
                </Link>
                <span className="c-prob"><Split3 m={m} /></span>
                {COLS.map(([k, l]) => <span key={k} className="c-odd"><OddsButton leg={by[k]} label={l} /></span>)}
                <span className="c-best">
                  {top && (
                    <>
                      <Grade g={top.grade} />
                      <span className="best-txt"><b>{top.short}</b> {pct(top.prob)}</span>
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
