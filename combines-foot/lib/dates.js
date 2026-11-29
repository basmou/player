import { TIMEZONE } from './config.js';

// Date du jour à Paris au format YYYY-MM-DD
export function parisDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

// Bornes UTC (sans millisecondes, format attendu par The Odds API)
// couvrant la journée parisienne `ymd` plus `extraDays` jours.
export function parisDayWindow(ymd, extraDays = 0) {
  const start = parisMidnightUtc(ymd);
  const end = new Date(start.getTime() + (1 + extraDays) * 86400000 - 1000);
  const fmt = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
  return { from: fmt(start), to: fmt(end) };
}

function parisMidnightUtc(ymd) {
  // Minuit à Paris = 22h ou 23h UTC la veille selon l'heure d'été
  const guess = new Date(`${ymd}T00:00:00Z`);
  const parisHour = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE, hour: '2-digit', hourCycle: 'h23',
  }).format(guess));
  const offsetH = parisHour; // 1 en hiver, 2 en été
  return new Date(guess.getTime() - offsetH * 3600000);
}

export function formatKickoff(iso) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIMEZONE, weekday: 'short', hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso));
}
