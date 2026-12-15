import { useEffect, useLayoutEffect, useState } from 'react';
import { readStorage, writeStorage } from './services/storage';

import { Context, useAppearance } from './useAppearance';
const defaults = {
  accent: '#8b5cf6',
  background: '#08090f',
  surface: '#151622',
  lighting: true,
  intensity: 38,
  blur: 24,
  radius: 14,
  autoplay: true,
  previews: true,
  reduce: false,
  quality: 'Balanced',
};
const themes = {
  midnight: 'Midnight Black',
  oled: 'OLED',
  crimson: 'Crimson Red',
  ocean: 'Ocean Blue',
  custom: 'Custom',
  iris: 'Iris',
  amber: 'Amber',
};
const colors = new Map();

function sample(image) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, 32, 32);
  const pixels = ctx.getImageData(0, 0, 32, 32).data;
  const bins = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = pixels.subarray(i, i + 3);
    const high = Math.max(r, g, b),
      saturation = high - Math.min(r, g, b);
    if (high < 36 || saturation < 16) continue;
    const key = [r, g, b].map((v) => Math.round((v / high) * 4)).join();
    const bin = bins.get(key) || {
      weight: 0,
      color: [r, g, b].map((v) => Math.round((v / high) * 218)),
    };
    bin.weight += saturation;
    bins.set(key, bin);
  }
  const best = [...bins.values()].sort((a, b) => b.weight - a.weight)[0];
  return best ? 'rgb(' + best.color.join(',') + ')' : '';
}

export function Appearance({ theme, media, blocked, apiKey, children }) {
  const [prefs, set] = useState(() => ({ ...defaults, ...readStorage('appearance_v1', {}) }));
  const [hero, setHero] = useState(null);
  const [preview, setPreview] = useState(null);
  const [hidden, hide] = useState(document.hidden);
  const [reduced, reduce] = useState(matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => reduce(query.matches),
      visibility = () => hide(document.hidden);
    query.addEventListener('change', change);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      query.removeEventListener('change', change);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  const low = prefs.quality === 'Low';
  const still = reduced || prefs.reduce || low;
  const video = !still && !hidden && !blocked && !navigator.connection?.saveData;
  const ambient = prefs.lighting && theme !== 'oled' && !low;
  const item = media || preview || hero;
  const path = ambient && (item?.backdrop_path || item?.poster_path);
  useEffect(() => {
    const style = document.documentElement.style;
    const apply = (color) => style.setProperty('--art', color || 'var(--accent-red)');
    if (!path || colors.has(path)) {
      apply(colors.get(path));
      return;
    }
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        colors.set(path, sample(image));
        apply(colors.get(path));
      } catch {
        apply();
      }
    };
    image.onerror = () => apply();
    image.src = 'https://image.tmdb.org/t/p/w300' + path;
    return () => {
      image.onload = image.onerror = null;
    };
  }, [path]);
  useLayoutEffect(() => {
    writeStorage('appearance_v1', prefs);
    const root = document.documentElement;
    root.dataset.still = String(still);
    const rgb = prefs.accent.match(/\w\w/g).map((v) => parseInt(v, 16));
    const vars = {
      'custom-rgb': rgb.join(','),
      'custom-bg': prefs.background,
      'custom-panel': prefs.surface,
      light: ambient ? prefs.intensity + '%' : '0%',
      'glass-blur': (low ? 0 : prefs.blur) + 'px',
      corner: prefs.radius + 'px',
    };
    for (const [name, value] of Object.entries(vars)) root.style.setProperty('--' + name, value);
  }, [prefs, ambient, still, low]);
  useEffect(() => {
    if (blocked || hidden) setPreview(null);
  }, [blocked, hidden]);
  return (
    <Context.Provider
      value={{
        prefs,
        set,
        setHero,
        preview,
        setPreview,
        blocked: blocked || hidden,
        still,
        video,
        apiKey,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function AppearanceControls({ theme, onThemeChange }) {
  const { prefs, set } = useAppearance();
  const update = (name, value) => set({ ...prefs, [name]: value });
  return (
    <fieldset className="palette-field">
      <legend>Appearance</legend>
      <div>
        {Object.entries(themes).map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-swatch={id}
            onClick={() => onThemeChange(id)}
            aria-pressed={id === theme}
          >
            <span />
            {label}
          </button>
        ))}
      </div>
      {theme === 'custom' &&
        ['accent', 'background', 'surface'].map((key) => (
          <label key={key}>
            {key}
            <input type="color" value={prefs[key]} onChange={(e) => update(key, e.target.value)} />
          </label>
        ))}
      <label>
        Performance
        <select value={prefs.quality} onChange={(e) => update('quality', e.target.value)}>
          {['High', 'Balanced', 'Low'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {Object.entries({
        lighting: 'Artwork lighting',
        autoplay: 'Autoplay muted trailers',
        previews: 'Card previews',
        reduce: 'Reduce motion',
      }).map(([key, label]) => (
        <label key={key}>
          {label}
          <input type="checkbox" checked={prefs[key]} onChange={(e) => update(key, e.target.checked)} />
        </label>
      ))}
      {Object.entries({
        intensity: ['Light intensity', 80],
        blur: ['Glass blur', 36],
        radius: ['Corner radius', 26],
      }).map(([key, [label, max]]) => (
        <label key={key}>
          {label} {prefs[key]}
          {key === 'intensity' ? '%' : 'px'}
          <input
            type="range"
            max={max}
            value={prefs[key]}
            onChange={(e) => update(key, +e.target.value)}
          />
        </label>
      ))}
      <p>
        OLED disables lighting. Low performance disables motion, blur and video previews. High enables
        video on cards. Changes save automatically.
      </p>
      <button
        type="button"
        onClick={() => {
          set(defaults);
          onThemeChange('midnight');
        }}
      >
        Reset appearance
      </button>
    </fieldset>
  );
}
