import { useState, useRef } from 'react';
import world from '@svg-maps/world';
import { api } from '../services/api';
export default function World({ apiKey, open }) {
  const [country, set] = useState(''),
    [results, show] = useState([]),
    [msg, say] = useState('');
  const seq = useRef(0);
  async function select(id) {
    const request = ++seq.current;
    set(id);
    show([]);
    say('Searching…');
    try {
      const data = await api.explore(
        'discover/movie',
        { with_origin_country: id.toUpperCase() },
        apiKey,
      );
      if (request === seq.current) {
        show(data.results);
        say(data.results.length ? '' : 'No movies found.');
      }
    } catch {
      say('Catalog unavailable.');
    }
  }
  return (
    <>
      <select aria-label="Country" value={country} onChange={(e) => select(e.target.value)}>
        <option value="" disabled>
          Pick a country
        </option>
        {world.locations.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
      <svg viewBox={world.viewBox} className="world">
        {world.locations.map((x) => (
          <path
            key={x.id}
            d={x.path}
            onClick={() => select(x.id)}
            className={x.id === country ? 'chosen' : ''}
          >
            <title>{x.name}</title>
          </path>
        ))}
      </svg>
      <small>
        Map by{' '}
        <a href="https://github.com/VictorCazanave/svg-maps" target="_blank" rel="noreferrer">
          Victor Cazanave
        </a>{' '}
        ·{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>{' '}
        · interactive colors added
      </small>
      <p>{msg}</p>
      <div className="tools">
        {results.map((x) => (
          <button key={x.id} onClick={() => open({ ...x, media_type: 'movie' })}>
            {nameOf(x)}
          </button>
        ))}
      </div>
    </>
  );
}
