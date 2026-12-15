import test from 'node:test';
import assert from 'node:assert/strict';
import { discover, related, surprise, titleKey } from '../src/services/discovery.js';

const film = { id: 1, title: 'Film', genre_ids: [35, 18], vote_average: 7 };
const show = { id: 1, name: 'Show', media_type: 'tv', genre_ids: [35], vote_average: 9 };
const other = { id: 2, title: 'Drama', genre_ids: [18, 35], vote_average: 6 };
const titles = [film, show, film, other];

test('repeated rows collapse without mixing movies and series', () => {
  assert.deepEqual(discover(titles, []), [film, show, other]);
  assert.deepEqual(discover(titles, [film], { hideSeen: true }), [show, other]);
});
test('combine mood, format, rating and history', () => {
  assert.deepEqual(discover(titles, [], { type: 'movie', rating: 7, mood: 'Make me laugh' }), [film]);
  assert.deepEqual(discover(titles, [], { mood: 'Other worlds' }), []);
});
test('genre overlap ranks above rating and excludes recent plays', () => {
  assert.deepEqual(related(titles, [film]), [other, show]);
  assert.deepEqual(related(titles, []), []);
});
test('shuffle handles empty and single lists and avoids immediate repeats', () => {
  assert.equal(surprise([]), undefined);
  assert.equal(surprise([film], titleKey(film)), film);
  assert.equal(surprise([film, show], titleKey(film)), show);
});
