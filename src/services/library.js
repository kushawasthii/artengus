import { readStorage, writeStorage, getMediaType } from './storage.js';
import { titleKey } from './discovery.js';
export const profile =
  typeof sessionStorage === 'undefined' ? 'main' : sessionStorage.getItem('viewer') || 'main';
export const scoped = (name) => (profile === 'main' ? name : profile + '_' + name);
export const load = (key, fallback = {}) => readStorage(scoped(key), fallback);
export const save = (key, data) => writeStorage(scoped(key), data);
export const privateMode = () => sessionStorage.getItem('private') === '1';
export const nameOf = (item) => item?.title || item?.name || 'Untitled';
export function record(item, season, episode) {
  if (privateMode()) return;
  const day = localDay(new Date());
  const log = load('journal', []);
  const id = titleKey(item);
  if (
    log[0]?.id === id &&
    log[0]?.day === day &&
    log[0]?.season === season &&
    log[0]?.episode === episode
  )
    return;
  save(
    'journal',
    [
      {
        day,
        id,
        season,
        episode,
        language: item.original_language,
        genres: item.genre_ids || [],
        name: nameOf(item),
      },
      ...log,
    ].slice(0, 3000),
  );
}
export function localDay(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export function top(values) {
  const counts = new Map();
  for (const value of values.filter(Boolean)) counts.set(value, (counts.get(value) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}
export function stats(log, now = new Date()) {
  const days = new Set(log.map((x) => x.day));
  let streak = 0;
  const cursor = new Date(now);
  if (!days.has(localDay(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(localDay(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    movies: new Set(log.filter((x) => x.id.startsWith('movie:')).map((x) => x.id)).size,
    episodes: new Set(
      log.filter((x) => x.id.startsWith('tv:')).map((x) => [x.id, x.season, x.episode].join('/')),
    ).size,
    language: top(log.map((x) => x.language)),
    genre: top(log.flatMap((x) => x.genres)),
    streak,
  };
}
const rules = [
  [/thrill|suspense|twist|shocking|mind.bend/i, [53, 9648]],
  [/space|sci.fi|mind.bend|time travel|alien/i, [878, 10765]],
  [/romanc|love/i, [10749]],
  [/comed|funny|laugh/i, [35]],
  [/scary|horror/i, [27]],
  [/action|fight|chase/i, [28, 10759]],
  [/crime|heist/i, [80]],
  [/drama/i, [18]],
  [/anim/i, [16]],
  [/fantasy|magic/i, [14]],
];
export function parseRequest(text) {
  const limit = text.match(/(?:under|less than|shorter than|within)\s*(\d+(?:\.\d+)?)\s*(h|m)/i);
  return {
    limit: limit ? Math.ceil(Number(limit[1]) * (limit[2].toLowerCase() === 'h' ? 60 : 1)) - 1 : null,
    like: text.match(/(?:like|similar to)\s+([^,.;]+)/i)?.[1]?.trim(),
    genres: [...new Set(rules.filter(([re]) => re.test(text)).flatMap(([, ids]) => ids))],
    words:
      text
        .toLowerCase()
        .match(/[\p{L}]{4,}/gu)
        ?.filter(
          (w) =>
            ![
              'like',
              'with',
              'that',
              'under',
              'hours',
              'movie',
              'film',
              'where',
              'from',
              'about',
              'this',
              'they',
              'find',
              'show',
            ].includes(w),
        ) || [],
  };
}
export function rank(items, request, seed) {
  const { words, genres, limit } = request;
  const scored = items
    .filter((item) => !seed || titleKey(item) !== titleKey(seed))
    .filter((item) => !limit || (item.runtime > 0 && item.runtime <= limit))
    .map((item) => {
      const body = (nameOf(item) + ' ' + item.overview).toLowerCase();
      const hits = words.filter((w) => body.includes(w)).length;
      const score =
        hits * 4 +
        (item.genre_ids || []).reduce(
          (n, g) => n + Number(genres.includes(g)) * 3 + Number(seed?.genre_ids?.includes(g)) * 2,
          0,
        );
      return { item, score };
    });
  return scored
    .filter((x) => x.score || !words.length || (limit && !genres.length))
    .sort((a, b) => b.score - a.score || b.item.vote_average - a.item.vote_average)
    .map((x) => x.item);
}
export function learn(items, history, likes) {
  const weights = new Map();
  const played = new Set(history.map(titleKey));
  for (const [i, item] of [...likes, ...history].entries()) {
    for (const g of item.genre_ids || []) weights.set(g, (weights.get(g) || 0) + 1 / Math.sqrt(1 + i));
  }
  return items
    .filter((x) => !played.has(titleKey(x)))
    .map((item) => ({
      item,
      score:
        (item.genre_ids || []).reduce((n, g) => n + (weights.get(g) || 0), 0) /
        Math.sqrt(item.genre_ids?.length || 1),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 15)
    .map((x) => x.item);
}
export const linkFor = (item) =>
  location.origin + location.pathname + '#/title/' + getMediaType(item) + '/' + Number(item.id);
export async function share(text, url) {
  try {
    if (navigator.share) await navigator.share({ text, url });
    else {
      await navigator.clipboard.writeText([text, url].filter(Boolean).join(' '));
      window.alert('Copied to clipboard');
    }
  } catch (err) {
    if (err.name !== 'AbortError') window.prompt('Copy to share', [text, url].filter(Boolean).join(' '));
  }
}
export async function model(prompt) {
  if (!globalThis.LanguageModel || (await LanguageModel.availability()) !== 'available') return '';
  const session = await LanguageModel.create();
  try {
    return await session.prompt(prompt);
  } finally {
    session.destroy();
  }
}

export async function digest(pin) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin))),
  ).join('-');
}

export function checkRadar() {
  if (!load('alerts', false) || globalThis.Notification?.permission !== 'granted') return;
  const rows = load('radar');
  for (const item of Object.values(rows))
    if (item.date && item.date <= localDay(new Date()) && !item.sent) {
      try {
        new Notification('Released · ' + item.name);
        item.sent = true;
      } catch {
        navigator.serviceWorker
          ?.getRegistration()
          .then((reg) => reg?.showNotification('Released · ' + item.name));
        item.sent = true;
      }
    }
  save('radar', rows);
}
