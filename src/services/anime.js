export const ANIME_PLAYERS = [
  { id: 'aniembed', name: 'AniEmbed', origin: 'https://aniembed.se' },
  { id: 'xxiku', name: 'XXIKU', origin: 'https://player.xxiku.com' },
];

export function isAnime(media) {
  return Boolean(media?.animeCatalog || (media?.original_language === 'ja' &&
    (media.genre_ids?.includes(16) || media.genres?.some(g => g?.id === 16 || g === 'Animation'))));
}

const valid = value => /^[1-9]\d{0,8}$/.test(String(value));

export function animeSelection(source, aniId, aniEp, track) {
  // Preserve bookmarks and Continue Watching entries from retired players.
  if (['aniflow', 'anikoto', 'vidplus'].includes(source)) source = ANIME_PLAYERS[0].id;
  if (!ANIME_PLAYERS.some(p => p.id === source) || !valid(aniId) || !valid(aniEp)) return null;
  return { source, aniId: Number(aniId), aniEp: Number(aniEp), track: track === 'dub' ? 'dub' : 'sub' };
}

export function animeParams(selection) {
  const { source, aniId, aniEp, track } = selection || {};
  return { source, aniId, aniEp, track };
}

// AniList entries may cover only one season or part of a season.
export function nextAnimeEpisode(selection, oldSeason, oldEpisode, season, episode) {
  if (!selection || season !== oldSeason) return null;
  return animeSelection(selection.source, selection.aniId,
    selection.aniEp + episode - oldEpisode, selection.track);
}

export function animeUrl({ source, aniId, aniEp, track }) {
  const selection = animeSelection(source, aniId, aniEp, track);
  if (!selection) throw new Error('Invalid anime selection');
  const path = selection.aniId + '/' + selection.aniEp;
  const { origin } = ANIME_PLAYERS.find(p => p.id === selection.source);
  switch (selection.source) {
    case 'aniembed': return origin + '/e/' + path + '?lang=' + selection.track + '&autoplay=1';
    case 'xxiku': return origin + '/embed/anime/' + path + '/' + selection.track + '?auto=1';
  }
}

export function anikotoLink(id, episode, title) {
  if (Number(id) === 212888 && valid(episode)) {
    return 'https://anikoto.cz/watch/overgeared-a487c/ep-' + episode;
  }
  return 'https://anikoto.cz/filter?keyword=' + encodeURIComponent(title);
}

const fields = `id title { english romaji native } format episodes status startDate { year }
  idMal nextAiringEpisode { episode airingAt } coverImage { large } bannerImage`;
const searchQuery = `query SearchAnime($title: String!) {
  Page(perPage: 24) {
    media(type: ANIME, search: $title, isAdult: false, sort: SEARCH_MATCH) { ${fields} }
  }
}`;
const entryQuery = `query AnimeEpisodes($id: Int!) {
  Media(id: $id, type: ANIME, isAdult: false) {
    ${fields}
    averageScore genres duration
    airingSchedule(notYetAired: false, perPage: 5) { nodes { episode } }
    streamingEpisodes { title }
    relations { edges { relationType node { id type isAdult format title { english romaji } startDate { year } } } }
  }
}`;

const cache = new Map();
async function request(query, variables) {
  const key = query+JSON.stringify(variables);
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.promise;
  const promise = fetch('https://graphql.anilist.co', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  }).then(async response => {
    if (!response.ok) throw new Error('AniList unavailable');
    const result = await response.json();
    if (!result.data || result.errors) throw new Error('AniList entry unavailable');
    return result.data;
  }).catch(error => { cache.delete(key); throw error; });
  cache.set(key, { expires: Date.now() + 300000, promise });
  return promise;
}

export async function searchAnime(title) {
  return (await request(searchQuery, { title })).Page.media;
}

export async function animeEntry(id) {
  return (await request(entryQuery, { id: Number(id) })).Media;
}

export function airedEpisodes(entry) {
  if (!entry || entry.status === 'NOT_YET_RELEASED') return 0;
  if (entry.format === 'MOVIE') return 1;
  if (entry.status === 'FINISHED' && entry.episodes) return entry.episodes;
  if (entry.nextAiringEpisode?.episode) return Math.max(0, entry.nextAiringEpisode.episode - 1);
  const schedule = entry.airingSchedule?.nodes?.map(n => n.episode) || [];
  const streamed = entry.streamingEpisodes?.map(e => Number(e.title?.match(/^Episode\s+(\d+)\b/i)?.[1]) || 0) || [];
  return Math.max(0, ...schedule, ...streamed) || entry.episodes || 0;
}

export function animeTitle(item) {
  return item?.title?.english || item?.title?.romaji || item?.title?.native || '';
}

const normalize = text => (text || '').normalize('NFKC').toLowerCase().replace(/[^\p{Letter}\p{Number}]/gu, '');
export function matchAnime(results, media, movie) {
  const names = [media.title, media.name, media.original_name, media.original_title].map(normalize).filter(Boolean);
  const year = Number((media.release_date || media.first_air_date || '').slice(0, 4));
  const candidates = results.filter(entry => (entry.format === 'MOVIE') === movie &&
    Object.values(entry.title).some(name => names.includes(normalize(name))));
  return candidates.find(entry => entry.startDate?.year === year) ||
    (candidates.length === 1 && (!year || Math.abs(candidates[0].startDate?.year - year) <= 1) ? candidates[0] : null);
}
 

export async function seasonal(ranked){
 const date=new Date();
 const season=['WINTER','SPRING','SUMMER','FALL'][Math.floor(date.getMonth()/3)];
 const params=ranked?'season:'+season+',seasonYear:'+date.getFullYear()+',sort:SCORE_DESC':'status:RELEASING,sort:POPULARITY_DESC';
 const data=await request('query { Page(perPage: 50){media(type:ANIME,isAdult:false,'+params+'){'+fields+' averageScore }}}',{});
 return ranked?data.Page.media:data.Page.media.filter(x=>x.nextAiringEpisode).sort((a,b)=>a.nextAiringEpisode.airingAt-b.nextAiringEpisode.airingAt);
}
