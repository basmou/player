'use client';

// État partagé côté navigateur : le coupon en cours et le suivi « Mes paris ».
// Tout reste dans le navigateur (localStorage) : rien n'est envoyé au serveur.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const Ctx = createContext(null);
const KEY = 'tribune.v1';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export const legKey = (l) => `${l.matchId}:${l.outcome}`;

// Ce qu'on garde d'une sélection dans le coupon
export function couponItem(l) {
  return {
    key: legKey(l), matchId: l.matchId, outcome: l.outcome, match: l.match, league: l.league,
    kickoff: l.kickoff, pick: l.pick, short: l.short, market: l.market, prob: l.prob, odds: l.odds,
    book: l.book, estimated: Boolean(l.estimated), grade: l.grade, myOdds: null,
  };
}

export function Store({ children }) {
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState([]);
  const [stake, setStake] = useState(10);
  const [bets, setBets] = useState([]);
  const [settings, setSettings] = useState({ bankroll: 100, monthlyLimit: 50 });
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState(null);
  const [favs, setFavs] = useState([]);

  useEffect(() => {
    const s = read();
    if (Array.isArray(s.items)) setItems(s.items);
    if (s.stake > 0) setStake(s.stake);
    if (Array.isArray(s.bets)) setBets(s.bets);
    if (s.settings) setSettings((x) => ({ ...x, ...s.settings }));
    if (Array.isArray(s.favs)) setFavs(s.favs);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ items, stake, bets, settings, favs }));
    } catch { /* stockage indisponible : on continue sans sauvegarde */ }
  }, [ready, items, stake, bets, settings, favs]);

  const notify = useCallback((text) => {
    setFlash({ text, at: Date.now() });
    setTimeout(() => setFlash((f) => (f && Date.now() - f.at >= 1900 ? null : f)), 2000);
  }, []);

  // Une seule sélection par match (comme chez les bookmakers)
  const toggle = useCallback((leg) => {
    setItems((list) => {
      const k = legKey(leg);
      if (list.some((i) => i.key === k)) return list.filter((i) => i.key !== k);
      return [...list.filter((i) => i.matchId !== leg.matchId), couponItem(leg)];
    });
  }, []);

  const replace = useCallback((legs) => {
    setItems(legs.map(couponItem));
    setOpen(true);
    notify(`${legs.length} sélection${legs.length > 1 ? 's' : ''} ajoutée${legs.length > 1 ? 's' : ''} au coupon`);
  }, [notify]);

  const value = useMemo(() => ({
    ready, items, stake, bets, settings, open, flash, favs,
    isFav: (team) => favs.includes(team),
    toggleFav: (team) => setFavs((f) => (f.includes(team) ? f.filter((x) => x !== team) : [...f, team])),
    setStake, setSettings, setOpen, notify, toggle, replace,
    has: (leg) => items.some((i) => i.key === legKey(leg)),
    remove: (key) => setItems((l) => l.filter((i) => i.key !== key)),
    clear: () => setItems([]),
    setMyOdds: (key, v) => setItems((l) => l.map((i) => (i.key === key ? { ...i, myOdds: v } : i))),
    saveBet: (bet) => setBets((b) => [{ id: `${Date.now()}`, createdAt: new Date().toISOString(), status: 'pending', ...bet }, ...b]),
    updateBet: (id, patch) => setBets((b) => b.map((x) => (x.id === id ? { ...x, ...patch } : x))),
    deleteBet: (id) => setBets((b) => b.filter((x) => x.id !== id)),
  }), [ready, items, stake, bets, settings, open, flash, favs, notify, toggle, replace]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  return useContext(Ctx);
}

// Calculs du coupon : cote, probabilité, espérance
export function couponTotals(items, stake) {
  const odds = items.reduce((s, i) => s * (i.myOdds || i.odds), 1);
  const prob = items.reduce((s, i) => s * i.prob, 1);
  return { odds, prob, ev: prob * odds - 1, gain: stake * odds, n: items.length };
}

// Mise conseillée : quart de Kelly plafonné à 5 % de la cagnotte ;
// si l'espérance est négative, 1 % maximum (« mise plaisir »).
export function suggestedStake(prob, odds, bankroll) {
  if (!(bankroll > 0) || !(odds > 1)) return { stake: 0, kind: 'none' };
  const f = (prob * odds - 1) / (odds - 1);
  const frac = f > 0 ? Math.min(0.05, f / 4) : 0.01;
  const stake = Math.max(0.5, Math.round(bankroll * frac * 2) / 2);
  return { stake, kind: f > 0 ? 'value' : 'fun', frac };
}
