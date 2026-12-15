import test from 'node:test';
import assert from 'node:assert/strict';
import { airedEpisodes, anikotoLink, matchAnime, animeSelection, animeUrl, isAnime, nextAnimeEpisode } from '../src/services/anime.js';

test('episode grids follow aired numbers for a single AniList entry', () => {
  assert.equal(airedEpisodes({ status: 'FINISHED', episodes: 37 }), 37);
  assert.equal(airedEpisodes({ status: 'RELEASING', episodes: 24, nextAiringEpisode: { episode: 8 } }), 7);
  assert.equal(airedEpisodes({ airingSchedule: { nodes: [{ episode: 1180 }, { episode: 1179 }] } }), 1180);
  assert.equal(airedEpisodes({ streamingEpisodes: [{ title: 'Episode 42 - Finale' }] }), 42);
  assert.equal(airedEpisodes({ format: 'MOVIE', status: 'NOT_YET_RELEASED' }), 0);
  assert.equal(airedEpisodes({ format: 'MOVIE', status: 'FINISHED' }), 1);
});

test('match by format, original title and year, leaving ambiguous remakes to the viewer', () => {
  const show = { format: 'TV', title: { native: 'ワンピース' }, startDate: { year: 1999 } };
  const film = { ...show, format: 'MOVIE' };
  const newer = { ...show, startDate: { year: 2026 } };
  const items = [film, newer, show];
  const media = { original_name: 'ワンピース', first_air_date: '1999-10-20' };
  assert.equal(matchAnime(items, media, false), show);
  assert.equal(matchAnime(items, media, true), film);
  assert.equal(matchAnime(items, { original_name: media.original_name }, false), null);
  assert.ok(isAnime({ animeCatalog: true }));
});

test('anime controls support both catalog and full details metadata', () => {
  assert.ok(isAnime({ original_language: 'ja', genre_ids: [16] }));
  assert.ok(isAnime({ original_language: 'ja', genres: [{ id: 16 }] }));
  assert.ok(!isAnime({ original_language: 'en', genre_ids: [16] }));
  assert.ok(!isAnime({ original_language: 'ja', genre_ids: [35] }));
});

test('all players use the selected AniList entry and anime episode', () => {
  const choice = animeSelection('aniembed', '21', '62', 'sub');
  assert.equal(animeUrl(choice), 'https://aniembed.se/e/21/62?lang=sub&autoplay=1');
  assert.equal(animeUrl({ ...choice, source: 'xxiku', track: 'dub' }), 'https://player.xxiku.com/embed/anime/21/62/dub?auto=1');
});

test('retired servers preserve bookmarks without reloading unavailable players', () => {
  for (const source of ['anikoto', 'aniflow', 'vidplus']) {
    assert.deepEqual(animeSelection(source, 21, 62, 'dub'), {source: 'aniembed', aniId: 21, aniEp: 62, track: 'dub'});
  }
  assert.equal(anikotoLink(212888, 2, 'Overgeared'), 'https://anikoto.cz/watch/overgeared-a487c/ep-2');
  assert.equal(anikotoLink(21, 1, 'One Piece'), 'https://anikoto.cz/filter?keyword=One%20Piece');
});

test('episode offsets follow the current season only', () => {
  const choice = animeSelection('aniflow', 21, 62, 'dub');
  assert.equal(nextAnimeEpisode(choice, 2, 1, 2, 4).aniEp, 65);
  assert.equal(nextAnimeEpisode(choice, 2, 1, 3, 1), null);
  assert.equal(nextAnimeEpisode({ ...choice, aniEp: 1 }, 2, 6, 2, 5), null);
});

test('untrusted URL parameters cannot select arbitrary hosts or inject query fields', () => {
  assert.equal(animeSelection('https://example.org', 21, 1, 'dub'), null);
  assert.equal(animeSelection('aniflow', '21/1', 1, 'dub'), null);
  assert.equal(animeSelection('aniflow', 21, -1, 'dub'), null);
  assert.equal(animeSelection('aniflow', 21, 1, 'other').track, 'sub');
});
