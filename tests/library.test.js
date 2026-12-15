import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRequest, rank, stats, learn } from '../src/services/library.js';
test('finder recognizes a similar title and strict runtime limit', () => {
  const req = parseRequest(
    'A mind-bending thriller like Interstellar, under 2 hours, with a shocking ending.',
  );
  assert.equal(req.limit, 119);
  assert.equal(req.like, 'Interstellar');
  assert.ok(req.genres.includes(53));
  const seed = { title: 'Interstellar', id: 1, genre_ids: [878] };
  assert.deepEqual(
    rank(
      [seed, { id: 2, runtime: 119, genre_ids: [53] }, { id: 3, runtime: 120, genre_ids: [53] }],
      req,
      seed,
    ).map((x) => x.id),
    [2],
  );
});
test('day streak counts unique local dates and episode starts', () => {
  const log = ['2026-03-01', '2026-02-28', '2026-02-28', '2026-02-26'].map((day) => ({
    day,
    id: 'tv:2',
    episode: 1,
    season: 1,
    genres: [35],
  }));
  const data = stats(log, new Date(2026, 2, 1));
  assert.equal(data.streak, 2);
  assert.equal(data.episodes, 1);
  assert.equal(data.genre, 35);
});
test('recommendations combine favorites and plays without repeating plays', () => {
  const items = [1, 2, 3].map((id) => ({ id, title: 'Movie ' + id, genre_ids: [id] }));
  assert.deepEqual(learn(items, [items[0]], [items[2]]), [items[2]]);
});
