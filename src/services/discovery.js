import { getMediaType } from './storage.js';

export const moods = {
  'Any mood': [],
  'Make me laugh': [35],
  Adrenaline: [28, 12, 10759],
  'Keep me guessing': [9648, 53, 80],
  'Other worlds': [878, 14, 10765],
  'Feel something': [18, 10749],
  'Family night': [10751],
};

export const titleKey = (item) => getMediaType(item) + ':' + item.id;
const genres = (item) => item.genre_ids || item.genres?.map((g) => g.id).filter(Boolean) || [];

export function discover(
  items,
  history,
  { mood = 'Any mood', type = 'all', rating = 0, hideSeen = false } = {},
) {
  const seen = new Set(history.map(titleKey));
  const unique = new Map();
  for (const item of items) {
    if (!item?.id || !(item.name || item.title)) continue;
    const key = titleKey(item);
    if (unique.has(key) || (hideSeen && seen.has(key))) continue;
    if (type !== 'all' && getMediaType(item) !== type) continue;
    if ((item.vote_average || 0) < rating) continue;
    if (moods[mood]?.length && !genres(item).some((id) => moods[mood].includes(id))) continue;
    unique.set(key, item);
  }
  return [...unique.values()];
}

export function related(items, history) {
  const seed = history.find((item) => genres(item).length);
  if (!seed) return [];
  const ids = new Set(genres(seed));
  return discover(items, history, { hideSeen: true })
    .map((item) => ({ item, overlap: genres(item).filter((id) => ids.has(id)).length }))
    .filter((match) => match.overlap)
    .sort((a, b) => b.overlap - a.overlap || (b.item.vote_average || 0) - (a.item.vote_average || 0))
    .slice(0, 15)
    .map((match) => match.item);
}

export function surprise(items, last) {
  const pool = items.length > 1 ? items.filter((item) => titleKey(item) !== last) : items;
  return pool[Math.floor(Math.random() * pool.length)];
}
