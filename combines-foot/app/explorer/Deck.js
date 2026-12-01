'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { couponTotals, legKey, useStore } from '../store.js';
import { Grade, book, hour, num, pct } from '../ui.js';
import { Ring } from '../viz.js';

export default function Deck({ cards }) {
  const s = useStore();
  const [i, setI] = useState(0);
  const [drag, setDrag] = useState({ x: 0, y: 0, on: false });
  const [leaving, setLeaving] = useState(null);
  const start = useRef(null);
  const card = cards[i];
  const t = couponTotals(s.items, s.stake);

  function decide(dir) {
    if (!card || leaving) return;
    setLeaving(dir);
    if (dir === 'right' && !s.items.some((x) => x.key === legKey(card))) s.toggle(card);
    setTimeout(() => { setI((n) => n + 1); setLeaving(null); setDrag({ x: 0, y: 0, on: false }); }, 260);
  }

  const onDown = (e) => { start.current = { x: e.clientX, y: e.clientY }; setDrag({ x: 0, y: 0, on: true }); e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e) => { if (start.current) setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, on: true }); };
  const onUp = () => {
    start.current = null;
    if (drag.x > 110) decide('right');
    else if (drag.x < -110) decide('left');
    else setDrag({ x: 0, y: 0, on: false });
  };

  const style = leaving
    ? { transform: `translate(${leaving === 'right' ? 140 : -140}%, 0) rotate(${leaving === 'right' ? 18 : -18}deg)`, opacity: 0 }
    : { transform: `translate(${drag.x}px, ${drag.y * 0.3}px) rotate(${drag.x / 18}deg)`, transition: drag.on ? 'none' : undefined };

  return (
    <div className="explorer">
      <div className="hello compact">
        <div>
          <span className="eyebrow">Explorer</span>
          <h1>Glisse à droite pour <em>garder</em>.</h1>
          <p>Les {cards.length} meilleures sélections du moment, de la plus fiable à la moins fiable. À gauche pour passer.</p>
        </div>
      </div>

      <div className="deck">
        {cards.slice(i + 1, i + 3).reverse().map((c, k, arr) => (
          <div key={legKey(c)} className="dcard glass back" style={{ '--k': arr.length - k }} aria-hidden="true" />
        ))}
        {card ? (
          <article
            key={legKey(card)}
            className={`dcard glass top ${drag.x > 40 ? 'yes' : drag.x < -40 ? 'no' : ''}`}
            style={style}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          >
            <span className="stamp yes">GARDER</span>
            <span className="stamp no">PASSER</span>
            <div className="dc-top"><span>{card.league}</span><span>{hour(card.kickoff)}</span></div>
            <div className="dc-match">{card.match.split(' - ').map((n) => <b key={n}>{n}</b>)}</div>
            <Ring p={card.prob} size={150} />
            <div className="dc-pick">{card.pick}</div>
            <div className="dc-row">
              <div><span>Cote</span><b>{card.estimated ? '≈' : ''}{num(card.odds)}</b><small>{book(card.book)}</small></div>
              <div><span>Cote juste</span><b>{num(card.fair)}</b><small>1 / proba</small></div>
              <div><span>Fiabilité</span><b><Grade g={card.grade} /></b><small>{card.notes?.length ? card.notes[0] : 'sources d\'accord'}</small></div>
            </div>
            <Link href={`/match/${encodeURIComponent(card.matchId)}`} className="dc-link" onPointerDown={(e) => e.stopPropagation()}>Voir le match →</Link>
          </article>
        ) : (
          <div className="dcard glass done">
            <b>Tu as tout vu.</b>
            <p>{s.items.length} sélection(s) dans ton coupon, cote {num(t.odds)}, {pct(t.prob)} de chances estimées.</p>
            <button className="btn glass-btn" onClick={() => setI(0)}>Recommencer</button>
          </div>
        )}
      </div>

      {card && (
        <div className="deck-act">
          <button className="round no" onClick={() => decide('left')} aria-label="Passer">✕</button>
          <span className="deck-n">{i + 1} / {cards.length}</span>
          <button className="round yes" onClick={() => decide('right')} aria-label="Garder">✓</button>
        </div>
      )}
      {s.items.length > 0 && (
        <div className="deck-sum glass">Coupon : <b>{s.items.length}</b> sélection(s) · cote <b>{num(t.odds)}</b> · {pct(t.prob)} <button className="link" onClick={() => s.setOpen(true)}>Ouvrir</button></div>
      )}
    </div>
  );
}
