'use client';

import { useMemo, useState } from 'react';
import { MatchTable } from '../odds.js';
import { Seg } from '../fx.js';
import { useStore } from '../store.js';
import { dayLabel, groupLegs, parisDay } from '../ui.js';

export default function MatchList({ matches, legs, today }) {
  const [q, setQ] = useState('');
  const [league, setLeague] = useState('');
  const [day, setDay] = useState('');
  const [sort, setSort] = useState('time');
  const [mine, setMine] = useState(false);
  const st = useStore();

  const legsByMatch = useMemo(() => groupLegs(legs), [legs]);
  const leagues = [...new Set(matches.map((m) => m.league))];
  const days = [...new Set(matches.map((m) => parisDay(m.kickoff)))];
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const list = useMemo(() => {
    let l = matches.filter((m) => (!league || m.league === league) && (!day || parisDay(m.kickoff) === day)
      && (!mine || st.isFav(m.home) || st.isFav(m.away))
      && (!q || norm(`${m.home} ${m.away} ${m.league}`).includes(norm(q))));
    if (sort === 'safe') {
      const top = (m) => Math.max(0, ...(legsByMatch[m.id] || []).map((x) => x.score));
      l = [...l].sort((a, b) => top(b) - top(a));
    }
    return l;
  }, [matches, league, day, q, sort, legsByMatch, mine, st]);

  const byDay = new Map();
  for (const m of list) {
    const d = parisDay(m.kickoff);
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d).push(m);
  }

  return (
    <>
      <div className="filters panel">
        <input type="search" placeholder="Rechercher une équipe…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={league} onChange={(e) => setLeague(e.target.value)} aria-label="Compétition">
          <option value="">Toutes les compétitions</option>
          {leagues.map((l) => <option key={l}>{l}</option>)}
        </select>
        <label className="switch"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /><i />Mes équipes{st.favs.length ? ` (${st.favs.length})` : ''}</label>
        <Seg label="Tri" value={sort} onChange={setSort} options={[{ value: 'time', label: 'Par heure' }, { value: 'safe', label: 'Plus sûrs d\'abord' }]} />
      </div>
      <div className="daystrip">
        <Seg label="Jour" value={day} onChange={setDay} options={[{ value: '', label: 'Tous' }, ...days.map((d) => ({ value: d, label: dayLabel(d, today).replace(/ \d{4}$/, '') }))]} />
      </div>
      {mine && st.favs.length === 0 && <div className="notice">Ajoute des équipes favorites avec l'étoile sur la page d'un match.</div>}
      {list.length === 0 && <div className="panel empty">Aucun match ne correspond.</div>}
      {sort === 'safe' ? (
        list.length > 0 && (
          <section className="panel"><header className="panel-h"><h2>Classés par sélection la plus fiable</h2></header>
            <MatchTable matches={list} legsByMatch={legsByMatch} groupBy="Tous" showDay /></section>
        )
      ) : [...byDay].map(([d, ms]) => (
        <section key={d} className="panel">
          <header className="panel-h"><h2>{dayLabel(d, today)}</h2><span className="muted">{ms.length} match{ms.length > 1 ? 's' : ''}</span></header>
          <MatchTable matches={ms} legsByMatch={legsByMatch} />
        </section>
      ))}
    </>
  );
}
