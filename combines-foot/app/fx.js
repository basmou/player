'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Reflet qui suit le pointeur sur les surfaces en verre
export function GlassFx() {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover)').matches) return undefined;
    let last = null;
    const move = (e) => {
      const el = e.target.closest?.('.glass, .panel, .kpi, .odd, .btn');
      if (last && last !== el) last.style.removeProperty('--lit');
      if (!el) { last = null; return; }
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
      el.style.setProperty('--lit', '1');
      last = el;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);
  return null;
}

// Pastille qui glisse sous l'élément actif d'un groupe (onglets, segments)
export function useThumb(selector, deps) {
  const ref = useRef(null);
  const [box, setBox] = useState(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const measure = () => {
      const el = root.querySelector(selector);
      if (!el) { setBox(null); return; }
      setBox({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  const style = box ? { '--tx': `${box.x}px`, '--ty': `${box.y}px`, '--tw': `${box.w}px`, '--th': `${box.h}px` } : undefined;
  return [ref, style, Boolean(box)];
}

// Contrôle segmenté avec pastille de verre qui glisse
export function Seg({ options, value, onChange, className = '', label }) {
  const [ref, style, ready] = useThumb('button.on', [value, options.length]);
  return (
    <div ref={ref} className={`seg ${ready ? 'has-thumb' : ''} ${className}`} style={style} role="radiogroup" aria-label={label}>
      <span className="seg-thumb" aria-hidden="true" />
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

// Nombre qui défile jusqu'à sa nouvelle valeur
export function Num({ value, format, duration = 650 }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (value == null || Number.isNaN(value)) { setShown(value); return undefined; }
    const start = performance.now();
    const a = from.current ?? value;
    let raf;
    const tick = (t) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - (1 - k) ** 3;
      setShown(a + (value - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value, duration]);
  return <>{format(shown ?? value)}</>;
}
