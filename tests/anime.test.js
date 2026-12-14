import test from 'node:test';
import assert from 'node:assert/strict';
import { animeSelection, animeUrl, isAnime, nextAnimeEpisode } from '../src/services/anime.js';

test('anime controls support both catalog and full details metadata', () => {
  assert.ok(isAnime({ original_language: 'ja', genre_ids: [16] }));
  assert.ok(isAnime({ original_language: 'ja', genres: [{ id: 16 }] }));
  assert.ok(!isAnime({ original_language: 'en', genre_ids: [16] }));
  assert.ok(!isAnime({ original_language: 'ja', genre_ids: [35] }));
});

test('all players use the selected AniList entry and anime episode', () => {
  const choice = animeSelection('aniflow', '21', '62', 'sub');
  assert.equal(animeUrl(choice), 'https://api.aniflow.cc/embed/ani/21/62/sub');
  assert.equal(animeUrl({ ...choice, source: 'anikoto', track: 'dub' }), 'https://megaplay.buzz/stream/ani/21/62/dub');
  assert.equal(animeUrl({ ...choice, source: 'vidplus', track: 'dub' }), 'https://player.vidplus.to/embed/anime/21/62?dub=true');
  assert.equal(animeUrl({ ...choice, source: 'vidplus' }), 'https://player.vidplus.to/embed/anime/21/62?dub=false');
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
