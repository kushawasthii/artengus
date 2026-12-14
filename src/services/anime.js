export const ANIME_PLAYERS = [
  { id: 'aniflow', name: 'AniFlow' },
  { id: 'anikoto', name: 'Anikoto' },
  { id: 'vidplus', name: 'VidPlus' },
];

export function isAnime(media) {
  return media?.original_language === 'ja' &&
    (media.genre_ids?.includes(16) || media.genres?.some(g => g?.id === 16 || g === 'Animation'));
}

const valid = value => /^[1-9]\d{0,8}$/.test(String(value));

export function animeSelection(source, aniId, aniEp, track) {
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
  switch (source) {
    case 'aniflow': return 'https://api.aniflow.cc/embed/ani/' + path + '/' + selection.track;
    case 'anikoto': return 'https://megaplay.buzz/stream/ani/' + path + '/' + selection.track;
    case 'vidplus': return 'https://player.vidplus.to/embed/anime/' + path + '?dub=' + (track === 'dub');
  }
}

const query = `query SearchAnime($title: String!) {
  Page(perPage: 15) {
    media(type: ANIME, search: $title, isAdult: false, sort: SEARCH_MATCH) {
      id title { english romaji } format episodes startDate { year }
    }
  }
}`;

export async function searchAnime(title, signal) {
  const response = await fetch('https://graphql.anilist.co', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { title } }),
  });
  if (!response.ok) throw new Error('AniList unavailable');
  return (await response.json()).data.Page.media;
}
