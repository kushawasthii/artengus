import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../api/catalog.js';
import { catalogNames, starterCatalog } from '../src/services/api.js';

test('backup keeps working rows when one upstream request fails', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, { signal }) => {
    assert.ok(signal instanceof AbortSignal);
    const { hostname, pathname } = new URL(url);
    requests.push(hostname);
    if (pathname.endsWith('/all/day')) throw new Error('offline');
    return Response.json({ results: [{ id: 123 }] });
  });
  const res = {
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; },
  };
  await catalog({ method: 'GET' }, res);
  assert.equal(res.code, 200);
  assert.equal(requests.length, catalogNames.length);
  assert.ok(requests.every(host => host === 'api.themoviedb.org'));
  assert.equal(Object.keys(res.data).length, catalogNames.length - 1);
  assert.equal(res.data.trending, undefined);
  assert.equal(res.data.animeSeries[0].animeCatalog, true);
  assert.equal(res.data.trendingMovies[0].media_type, 'movie');
  assert.ok(starterCatalog.trending.every(item => item.id && (item.name || item.title)));
});
