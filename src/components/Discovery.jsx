import {Finder} from './Explore';
import { useMemo, useState } from 'react';
import { Shuffle, Sparkles, ChevronDown, Star, Plus, Check } from 'lucide-react';
import { discover, moods, related, surprise, titleKey } from '../services/discovery';
import { getMediaType, isSameMedia } from '../services/storage';
import MediaRow from './MediaRow';
import './discovery.css';

const initial = { mood: 'Any mood', type: 'all', rating: 0, hideSeen: false, list: false };

export default function Discovery({ apiKey,catalog, history, ...actions }) {
  const { watchlist, onToggleWatchlist, onMediaClick } = actions;
  const [open, toggle] = useState(false);
  const [filters, set] = useState(initial);
  const [last, pick] = useState(null);
  const all = useMemo(() => Object.values(catalog).flat(), [catalog]);
  const matches = useMemo(
    () => discover(filters.list ? watchlist : all, history, filters),
    [all, history, filters, watchlist],
  );
  const recommended = useMemo(() => related(all, history), [all, history]);
  const seed = history.find((item) => item.genre_ids?.length || item.genres?.some((g) => g.id));
  const choice = matches.find((item) => titleKey(item) === last);
  const saved = choice && watchlist.some((w) => isSameMedia(w, choice));
  function change(values) {
    set({ ...filters, ...values });
    pick(null);
  }
  function roll() {
    const item = surprise(matches, last);
    if (item) {
      pick(titleKey(item));
      toggle(true);
    }
  }
  return (
    <>
      <section className="discover" aria-label="Movie night">
        <Finder items={all} apiKey={apiKey} {...actions}/>
        <div className="discover-bar">
          <button aria-expanded={open} aria-controls="discovery-filters" onClick={() => toggle(!open)}>
            <Sparkles size={17} /> Find your mood <ChevronDown size={15} />
          </button>
          <button className="shuffle" disabled={!matches.length} onClick={roll}>
            <Shuffle size={16} /> {choice && open ? 'Pick again' : 'Surprise me'}
          </button>
        </div>
        <div id="discovery-filters" hidden={!open}>
          <div className="moods">
            {Object.keys(moods).map((mood) => (
              <button key={mood} aria-pressed={filters.mood === mood} onClick={() => change({ mood })}>
                {mood}
              </button>
            ))}
          </div>
          <div className="criteria">
            <select
              aria-label="Format"
              value={filters.type}
              onChange={(e) => change({ type: e.target.value })}
            >
              <option value="all">All formats</option>
              <option value="movie">Movies</option>
              <option value="tv">Series</option>
            </select>
            <select
              aria-label="Minimum rating"
              value={filters.rating}
              onChange={(e) => change({ rating: Number(e.target.value) })}
            >
              <option value="0">All ratings</option>
              {[6, 7, 8, 9].map((v) => (
                <option key={v} value={v}>
                  {v}+ stars
                </option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={filters.list}
                onChange={(e) => change({ list: e.target.checked })}
              />{' '}
              My List only
            </label>
            <label>
              <input
                type="checkbox"
                checked={filters.hideSeen}
                onChange={(e) => change({ hideSeen: e.target.checked })}
              />{' '}
              Hide recent plays
            </label>
            <button onClick={() => change(initial)}>Reset</button>
          </div>
          <p role="status">
            {matches.length
              ? matches.length + (matches.length === 1 ? ' title matches' : ' titles match')
              : filters.list && !watchlist.length
                ? 'Add titles to My List to pick from it.'
                : 'No matches. Try a different mood or lower the rating.'}
          </p>
          {choice && (
            <article className="night-pick" key={last} aria-live="polite">
              {choice.backdrop_path && (
                <img src={'https://image.tmdb.org/t/p/w500' + choice.backdrop_path} alt="" />
              )}
              <div>
                <small>
                  <Star size={12} /> {choice.vote_average?.toFixed(1) || 'NR'} ·{' '}
                  {getMediaType(choice) === 'tv' ? 'Series' : 'Movie'}
                </small>
                <h3>{choice.title || choice.name}</h3>
                <p>{choice.overview}</p>
                <div className="moods">
                  <button onClick={() => onMediaClick(choice)}>More info</button>
                  <button aria-pressed={saved} onClick={() => onToggleWatchlist(choice)}>
                    {saved ? <Check size={15} /> : <Plus size={15} />} My List
                  </button>
                </div>
              </div>
            </article>
          )}
        </div>
      </section>
      {open && matches.length > 0 && <MediaRow title="Your matches" items={matches} {...actions} />}
      {!open && recommended.length > 0 && seed && (
        <MediaRow
          title={'Because you watched ' + (seed.title || seed.name)}
          items={recommended}
          {...actions}
        />
      )}
    </>
  );
}
