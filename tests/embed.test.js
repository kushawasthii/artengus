import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYERS, preferredPlayer, buildEmbedUrl, vidLinkUrl, buildIframeSnippet } from '../src/services/embed.js';

test('only protected in-app players can be saved as a provider', () => {
  assert.equal(preferredPlayer({}).id, 'vidzee');
  assert.equal(preferredPlayer({ provider: '1embed' }).id, '1embed');
  assert.equal(preferredPlayer({ autoplay: false }).id, '1embed');
  assert.equal(preferredPlayer({ audio: 'hi' }).id, '1embed');
  assert.equal(preferredPlayer({ provider: 'https://example.org' }).id, 'vidzee');
  assert.deepEqual(PLAYERS.map(player => player.id), ['vidzee', '1embed']);
});

test('switching players preserves episodes and isolates player options', () => {
  const title = { mediaType: 'tv', tmdbId: 66732, season: 2, episode: 3, audio: 'hi', server: 's6' };
  assert.equal(buildEmbedUrl({ ...title, provider: 'vidzee' }), 'https://player.vidzee.wtf/embed/tv/66732/2/3');
  assert.equal(buildEmbedUrl({ ...title, provider: '1embed' }), 'https://1embed.lol/tv/66732/2/3?server=s6&audio=hi');
  assert.equal(vidLinkUrl(title), 'https://vidlink.pro/tv/66732/2/3');
});

test('movie links omit episode numbers and exported iframes stay restricted', () => {
  const title = { mediaType: 'movie', tmdbId: 550 };
  assert.equal(vidLinkUrl(title), 'https://vidlink.pro/movie/550');
  for (const { id } of PLAYERS) {
    const url = buildEmbedUrl({ ...title, provider: id });
    assert.match(new URL(url).pathname, /\/movie\/550$/);
    assert.match(buildIframeSnippet(url), /sandbox="allow-scripts allow-same-origin"/);
  }
});
