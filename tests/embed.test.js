import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEmbedUrl, vidZeeUrl, vidLinkUrl, buildIframeSnippet, streamingSite, getNextServerId } from '../src/services/embed.js';

test('BRAVE is selectable in the server cycle for the same episode', () => {
  const server = getNextServerId('s3');
  assert.equal(server, 's7');
  assert.equal(buildEmbedUrl({ mediaType: 'tv', tmdbId: 255834, server }), 'https://1embed.lol/tv/255834/1/1?server=s7');
});

test('only recognized HTTPS streaming sites are shown as direct links', () => {
  assert.equal(streamingSite('https://www.paramountplus.com/shows/garfield/').name, 'Paramount+');
  for (const value of [null, 'http://netflix.com', 'https://netflix.com.example.org', 'javascript:alert(1)']) {
    assert.equal(streamingSite(value), null);
  }
});

test('old saved VidZee preferences cannot load a restricted external player in the iframe', () => {
  const url = buildEmbedUrl({ provider: 'vidzee', mediaType: 'movie', tmdbId: 550 });
  assert.equal(url, 'https://1embed.lol/movie/550?server=s1');
  assert.match(buildIframeSnippet(url), /sandbox="allow-scripts allow-same-origin"/);
});

test('external links preserve episodes without passing in-app player preferences', () => {
  const title = { mediaType: 'tv', tmdbId: 66732, season: 2, episode: 3, audio: 'hi', server: 's6' };
  assert.equal(vidZeeUrl(title), 'https://player.vidzee.wtf/embed/tv/66732/2/3');
  assert.equal(buildEmbedUrl(title), 'https://1embed.lol/tv/66732/2/3?server=s6&audio=hi');
  assert.equal(vidLinkUrl(title), 'https://vidlink.pro/tv/66732/2/3');
});

test('external movie links omit episode numbers', () => {
  const title = { mediaType: 'movie', tmdbId: 550 };
  assert.equal(vidZeeUrl(title), 'https://player.vidzee.wtf/embed/movie/550');
  assert.equal(vidLinkUrl(title), 'https://vidlink.pro/movie/550');
});

test('provider defaults retry preserves the title and episode and drops overrides', () => {
  const prefs = {automatic:true,server:'s3',audio:'hi',autoplay:true,autonext:true,color:'123456'};
  assert.equal(buildEmbedUrl({...prefs,mediaType:'movie',tmdbId:1368337}), 'https://1embed.lol/movie/1368337');
  assert.equal(buildEmbedUrl({...prefs,mediaType:'tv',tmdbId:12,season:3,episode:7}), 'https://1embed.lol/tv/12/3/7');
});
