import { useState, useMemo, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { getMediaType } from '../services/storage';
import { load, save, rank, parseRequest, model, learn, nameOf, localDay } from '../services/library';
import { discover, titleKey } from '../services/discovery';
import MediaRow from './MediaRow';

export function Finder({ items, apiKey, ...actions }) {
  const [query, set] = useState(''),
    [results, show] = useState([]),
    [status, say] = useState(''),
    [busy, wait] = useState(false);
  async function find(e) {
    e.preventDefault();
    if (!query.trim() || busy) return;
    wait(true);
    show([]);
    say('Searching plots and similar titles…');
    try {
      const req = parseRequest(query);
      const seed = req.like ? (await api.searchMedia(req.like, apiKey))[0] : null;
      const fetchMovies = async (path, params = {}) => {
        const data = await api.explore(path, params, apiKey).catch(() => ({}));
        return (data.results || []).map((x) => ({ ...x, media_type: 'movie' }));
      };
      const [remote, similar] = await Promise.all([
        fetchMovies('discover/movie', {
          'vote_count.gte': 50,
          ...(req.limit ? { 'with_runtime.lte': req.limit, 'with_runtime.gte': 1 } : {}),
          ...(req.genres.length ? { with_genres: req.genres.join('|') } : {}),
        }),
        seed ? fetchMovies(getMediaType(seed) + '/' + seed.id + '/recommendations') : [],
      ]);
      const candidates = discover(
        [...similar.map((x) => ({ ...x, media_type: seed && getMediaType(seed) })), ...items, ...remote],
        [],
      );
      let hits = rank(candidates, { ...req, limit: null }, seed);
      if (req.limit) {
        const allowed = new Set(remote.map(titleKey));
        const extras = hits
          .filter((x) => getMediaType(x) === 'movie' && !allowed.has(titleKey(x)))
          .slice(0, 6);
        const details = await Promise.all(extras.map((x) => api.getDetails('movie', x.id, apiKey)));
        hits = hits.filter(
          (x) =>
            allowed.has(titleKey(x)) ||
            details.some(
              (d) =>
                d?.id === x.id && getMediaType(x) === 'movie' && d.runtime > 0 && d.runtime <= req.limit,
            ),
        );
        if (!hits.length) hits = remote.filter((x) => !seed || titleKey(x) !== titleKey(seed));
      }
      let smart = false;
      if (hits.length) {
        const pool = hits.slice(0, 16);
        const reply = await model(
          'Return only a JSON array of up to eight matching index numbers for this request: ' +
            query +
            '\n' +
            JSON.stringify(pool.map((x, i) => [i, nameOf(x), x.overview?.slice(0, 240)])),
        ).catch(() => '');
        if (reply)
          try {
            const order = JSON.parse(reply);
            const best = order.filter((i) => Number.isInteger(i) && pool[i]).map((i) => pool[i]);
            if (best.length) {
              hits = discover([...best, ...hits], []);
              smart = true;
            }
          } catch {
            /* Use local ranking. */
          }
      }
      show(hits.slice(0, 20));
      say(
        hits.length
          ? (smart ? 'On-device AI' : 'Plot & genre matches') +
              (req.limit ? ' · under ' + (req.limit + 1) + ' minutes' : '') +
              ' · Scene and ending matches are approximate.'
          : 'No plot matches. Try a character, setting or genre.',
      );
    } catch {
      say('Search unavailable. Try a shorter description.');
    } finally {
      wait(false);
    }
  }
  return (
    <div className="finder">
      <form className="tools" onSubmit={find}>
        <input
          aria-label="Describe a movie"
          placeholder="Describe a plot or scene…"
          maxLength={250}
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        <button disabled={busy || !query.trim()}>Find a film</button>
      </form>
      <small role="status">{status}</small>
      {results.length > 0 && <MediaRow title="Story matches" items={results} {...actions} />}
    </div>
  );
}

export function Collections({ catalog, history, apiKey, ...actions }) {
  const [language, choose] = useState(() => load('language', 'hi'));
  const [rows, put] = useState({});
  const anchor = useRef(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          show(true);
          observer.disconnect();
        }
      },
      { rootMargin: '500px' },
    );
    observer.observe(anchor.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible) return;
    let active = true;
    const day = (n) => localDay(new Date(Date.now() + 86400000 * n));
    const fresh = { 'primary_release_date.lte': day(0), 'vote_count.gte': 15 };
    const queries = {
      'Popular in India': {
        region: 'IN',
        watch_region: 'IN',
        with_watch_monetization_types: 'flatrate',
        ...fresh,
      },
      'New on streaming · India': {
        watch_region: 'IN',
        with_watch_monetization_types: 'flatrate',
        'primary_release_date.gte': day(-120),
        ...fresh,
        sort_by: 'primary_release_date.desc',
      },
      'Under 90 minutes': { 'with_runtime.gte': 40, 'with_runtime.lte': 89, ...fresh },
      'Coming soon': { 'primary_release_date.gte': day(1), 'primary_release_date.lte': day(120) },
      'Recent releases': { 'primary_release_date.gte': day(-45), ...fresh },
      'Language picks': { with_original_language: language, ...fresh },
      'Hidden gems': {
        'vote_count.gte': 60,
        'vote_count.lte': 900,
        'vote_average.gte': 7.4,
        sort_by: 'vote_average.desc',
      },
    };
    for (const [title, params] of Object.entries(queries))
      api
        .explore('discover/movie', params, apiKey)
        .then((data) => {
          if (active)
            put((prev) => ({
              ...prev,
              [title]: data.results.map((x) => ({ ...x, media_type: 'movie' })),
            }));
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [visible, language, apiKey]);
  const all = useMemo(() => discover(Object.values(catalog).flat(), []), [catalog]);
  const today = localDay(new Date()).slice(5);
  const selections = {
    'For you': learn(all, history, [...actions.watchlist, ...load('winners', [])]),
    'Continue your series': history.filter(
      (x) => getMediaType(x) === 'tv' && !load('finished')[titleKey(x)],
    ),
    'On this day in cinema': all.filter((x) => x.release_date?.slice(5) === today),
    'Weekend binge picks': (catalog.topRatedTv || []).slice(0, 12),
    'Audience favorites': all
      .filter((x) => x.vote_average >= 8 && x.vote_count >= 500)
      .sort((a, b) => b.vote_average - a.vote_average)
      .slice(0, 16),
    ...rows,
  };
  return (
    <div ref={anchor}>
      <div className="tools inset">
        <label>
          Language picks{' '}
          <select
            value={language}
            onChange={(e) => {
              choose(e.target.value);
              save('language', e.target.value);
            }}
          >
            {Object.entries({
              hi: 'Hindi',
              en: 'English',
              ta: 'Tamil',
              te: 'Telugu',
              ml: 'Malayalam',
              kn: 'Kannada',
              bn: 'Bengali',
              ja: 'Japanese',
              ko: 'Korean',
              fr: 'French',
              es: 'Spanish',
            }).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {Object.entries(selections).map(([title, items]) =>
        items?.length ? <MediaRow key={title} title={title} items={items} {...actions} /> : null,
      )}
    </div>
  );
}
