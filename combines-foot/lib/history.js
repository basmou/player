// Historique des combinés dans Firebase Firestore.
// Variables : FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
// (compte de service : console Firebase > Paramètres du projet > Comptes de service).
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { TARGETS, findCombo } from './target.js';
import { allLegs, legWon } from './combos.js';
import { fetchScores } from './oddsApi.js';

const COLLECTION = 'combines';

export function historyEnabled() {
  return Boolean(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY);
}

function db() {
  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        // Vercel stocke les retours à la ligne sous forme de "\n"
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
  }
  return getFirestore();
}

// Enregistre le combiné du jour pour chaque cote (une seule fois par jour)
export async function saveDailyCombos(data) {
  const col = db().collection(COLLECTION);
  const legs = allLegs(data.matches);
  const saved = [];
  for (const target of TARGETS) {
    const id = `${data.date}_${target}`;
    const ref = col.doc(id);
    if ((await ref.get()).exists) continue;
    const combo = findCombo(legs, target);
    if (!combo) continue;
    const sportOf = Object.fromEntries(data.matches.map((m) => [m.id, m.sportKey]));
    await ref.set({
      date: data.date,
      target,
      odds: combo.odds,
      prob: combo.prob,
      estimated: Boolean(combo.estimated),
      status: 'pending',
      createdAt: new Date().toISOString(),
      legs: combo.legs.map((l) => ({
        eventId: l.matchId,
        sportKey: sportOf[l.matchId] || null,
        match: l.match,
        league: l.league,
        kickoff: l.kickoff,
        pick: l.pick,
        outcome: l.outcome,
        odds: l.odds,
        prob: l.prob,
        result: null,
      })),
    });
    saved.push(id);
  }
  return saved;
}

// Valide les combinés en attente grâce aux scores des 3 derniers jours
export async function settlePending() {
  const col = db().collection(COLLECTION);
  const snap = await col.where('status', '==', 'pending').get();
  if (snap.empty) return [];

  const now = Date.now();
  const docs = snap.docs.map((d) => ({ ref: d.ref, ...d.data() }));
  const sports = new Set();
  for (const d of docs) for (const l of d.legs) if (l.sportKey && Date.parse(l.kickoff) + 3 * 3600e3 < now) sports.add(l.sportKey);

  const scores = new Map(); // eventId -> { home, away }
  for (const sport of sports) {
    const list = await fetchScores(sport).catch(() => []);
    for (const ev of list) {
      if (!ev.completed || !ev.scores) continue;
      const get = (name) => Number(ev.scores.find((s) => s.name === name)?.score);
      scores.set(ev.id, { home: get(ev.home_team), away: get(ev.away_team) });
    }
  }

  const settled = [];
  for (const d of docs) {
    let changed = false;
    const legs = d.legs.map((l) => {
      if (l.result) return l;
      const s = scores.get(l.eventId);
      if (!s || Number.isNaN(s.home) || Number.isNaN(s.away)) {
        // Match introuvable 4 jours après : annulé (reporté, etc.)
        if (Date.parse(l.kickoff) + 4 * 86400e3 < now) { changed = true; return { ...l, result: 'void' }; }
        return l;
      }
      changed = true;
      return { ...l, score: `${s.home}-${s.away}`, result: legWon(l.outcome, s.home, s.away) ? 'won' : 'lost' };
    });
    if (!changed) continue;
    const anyLost = legs.some((l) => l.result === 'lost');
    const allDone = legs.every((l) => l.result);
    const status = anyLost ? 'lost' : allDone ? (legs.every((l) => l.result === 'void') ? 'void' : 'won') : 'pending';
    // Une sélection annulée compte pour une cote de 1
    const finalOdds = legs.reduce((s, l) => s * (l.result === 'void' ? 1 : l.odds), 1);
    await d.ref.update({ legs, status, finalOdds, settledAt: status === 'pending' ? null : new Date().toISOString() });
    if (status !== 'pending') settled.push(`${d.date}_${d.target}`);
  }
  return settled;
}

// Lecture pour la page Historique
export async function readHistory(limit = 150) {
  const snap = await db().collection(COLLECTION).orderBy('date', 'desc').limit(limit).get();
  return snap.docs.map((d) => {
    const { legs, ...rest } = d.data();
    return { id: d.id, ...rest, legs };
  });
}

// Statistiques par cote : joués, gagnés, taux, bénéfice pour 10 € par combiné
export function summarize(items, stake = 10) {
  const by = {};
  for (const t of TARGETS) by[t] = { target: t, played: 0, won: 0, profit: 0 };
  const all = { target: 'all', played: 0, won: 0, profit: 0 };
  for (const it of items) {
    if (it.status !== 'won' && it.status !== 'lost') continue;
    for (const s of [by[it.target], all]) {
      if (!s) continue;
      s.played++;
      if (it.status === 'won') { s.won++; s.profit += stake * ((it.finalOdds || it.odds) - 1); } else s.profit -= stake;
    }
  }
  return { all, byTarget: TARGETS.map((t) => by[t]) };
}
