import { useEffect, useState, useRef, lazy, Suspense } from 'react';
import {
  load,
  save,
  profile,
  privateMode,
  stats,
  share,
  digest,
  nameOf,
  top,
} from '../services/library';
import { readStorage, writeStorage } from '../services/storage';
import { discover, titleKey } from '../services/discovery';
import { MOVIE_GENRES, TV_GENRES, api } from '../services/api';
const Play = lazy(() => import('./Play'));
const World = lazy(() =>
  import('./World').catch(() => ({
    default: () => <p>Connect to the internet to load the world map.</p>,
  })),
);
const Cloud = lazy(() => import('./Cloud'));

function Dashboard({ apiKey }) {
  const log = load('journal', []),
    [month, set] = useState(''),
    [credits, show] = useState('');
  const selected = log.filter((x) => x.day.startsWith(month));
  const data = stats(selected);
  const genre = [...MOVIE_GENRES, ...TV_GENRES].find((x) => +x.id === data.genre)?.name;
  const hours =
    Object.entries(load('minutes'))
      .filter(([day]) => day.startsWith(month))
      .reduce((n, [, v]) => n + v, 0) / 3600;
  const metrics = {
    'Movies started': data.movies,
    'Episodes started': data.episodes,
    'Day streak': data.streak,
    'Player hours': hours.toFixed(1),
    'Favorite genre': genre || '—',
    'Top language': data.language || '—',
  };
  const days = [...new Set(selected.map((x) => x.day))];
  async function favorites() {
    show('Checking credits…');
    const ids = [...new Set(selected.map((x) => x.id))].slice(0, 10);
    const credits = await Promise.all(
      ids.map((id) => api.explore(id.replace(':', '/') + '/credits', {}, apiKey).catch(() => null)),
    );
    const actor = top(credits.flatMap((x) => x?.cast?.slice(0, 6).map((a) => a.name) || []));
    const director = top(
      credits.flatMap((x) => x?.crew?.filter((a) => a.job === 'Director').map((a) => a.name) || []),
    );
    show(
      'Recurring actor · ' + (actor || '—') + ' / Director · ' + (director || '—') + ' (last 10 titles)',
    );
  }
  return (
    <>
      <div className="tools">
        <h3>Your cinema journey</h3>
        <select
          aria-label="Report month"
          value={month}
          onChange={(e) => {
            set(e.target.value);
            show('');
          }}
        >
          <option value="">All time</option>
          {[...new Set(log.map((x) => x.day.slice(0, 7)))].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <div className="metrics">
        {Object.entries(metrics).map(([label, value]) => (
          <div key={label}>
            <strong>{value}</strong>
            {label}
          </div>
        ))}
      </div>
      <p>
        {Object.entries(load('finished')).filter(([k, v]) => v && k.startsWith('tv:')).length} series
        marked complete overall. Hours measure foreground player time, including pauses. Tracking starts
        with this update.
      </p>
      <div className="tools">
        {days.length > 0 && <button onClick={favorites}>Explore credits</button>}
        <button
          onClick={() =>
            share(
              'My cinema journey · ' +
                Object.entries(metrics)
                  .map(([a, b]) => a + ' ' + b)
                  .join(' · '),
            )
          }
        >
          Share my stats
        </button>
      </div>
      <p>{credits}</p>
      <h3>Viewing calendar</h3>
      <div className="tools">
        {days.slice(0, 62).map((day) => (
          <details key={day}>
            <summary>{day}</summary>
            {selected
              .filter((x) => x.day === day)
              .map((x, i) => (
                <p key={i}>{x.name}</p>
              ))}
          </details>
        ))}
      </div>
      <p>
        {days.length ? '★ First screening' : 'Play a title to start tracking.'}{' '}
        {data.streak >= 3 && '★ Three-day streak'} {data.movies >= 10 && '★ Ten-film club'}
      </p>
      {Object.values(load('reviews')).map((x, i) => (
        <p key={i}>
          {x.name} · {x.rating}/5 · {x.text}
        </p>
      ))}
    </>
  );
}
function Profiles({ watchlist }) {
  const people = readStorage('people', { main: 'Main' });
  const [name, set] = useState(''),
    [incognito, toggle] = useState(privateMode),
    [pin, code] = useState(''),
    [approved, approve] = useState([]);
  function enter(id) {
    sessionStorage.setItem('viewer', id);
    location.hash = '/home';
    location.reload();
  }
  return (
    <>
      <div className="tools">
        {Object.entries(people).map(([id, label]) => (
          <button key={id} aria-pressed={id === profile} onClick={() => enter(id)}>
            {label}
          </button>
        ))}
      </div>
      <form
        className="tools"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const id = crypto.randomUUID();
          writeStorage('people', { ...people, [id]: name.trim() });
          enter(id);
        }}
      >
        <input
          placeholder="New profile name"
          aria-label="New profile name"
          maxLength={25}
          value={name}
          onChange={(e) => set(e.target.value)}
        />
        <button>Create profile</button>
      </form>
      <label>
        <input
          type="checkbox"
          checked={incognito}
          onChange={(e) => {
            sessionStorage.setItem('private', e.target.checked ? '1' : '0');
            toggle(e.target.checked);
          }}
        />{' '}
        Incognito for this tab
      </label>
      <p>
        Profiles have separate lists, reviews and viewing histories on this device. Incognito stops new
        local play records. Providers may still log activity.
      </p>
      <h3>Kids mode</h3>
      <p>
        Choose approved titles from My List and set a PIN to exit. This local lock can be cleared in
        browser storage. External streams may show third-party content.
      </p>
      <div className="tools">
        {watchlist.map((x) => (
          <button
            key={titleKey(x)}
            aria-pressed={approved.includes(x)}
            onClick={() =>
              approve(approved.includes(x) ? approved.filter((y) => y !== x) : [...approved, x])
            }
          >
            {nameOf(x)}
          </button>
        ))}
      </div>
      <div className="tools">
        <input
          aria-label="Kids exit PIN"
          type="password"
          inputMode="numeric"
          placeholder="4–8 digit PIN"
          value={pin}
          onChange={(e) => code(e.target.value)}
        />
        <button
          disabled={!approved.length || !/^\d{4,8}$/.test(pin)}
          onClick={async () => {
            writeStorage('kidsLock', { pin: await digest(pin), approved });
            location.reload();
          }}
        >
          Start kids mode
        </button>
      </div>
    </>
  );
}
function Radar() {
  const [rows, set] = useState(load('radar'));
  return (
    <>
      <p>Reminders are checked when you open the app. Dates are original release dates.</p>
      {'Notification' in window && (
        <button
          onClick={async () => {
            const permission = await Notification.requestPermission();
            save('alerts', permission === 'granted');
            window.alert(permission);
          }}
        >
          Enable device reminders
        </button>
      )}
      {Object.entries(rows).map(([key, item]) => (
        <div key={key} className="tools">
          <strong>{item.name}</strong>
          {item.date || 'Date unknown'}
          <button
            onClick={() => {
              const next = { ...rows };
              delete next[key];
              save('radar', next);
              set(next);
            }}
          >
            Remove
          </button>
        </div>
      ))}
      {!Object.keys(rows).length && <p>Add a title from its details page.</p>}
    </>
  );
}

export default function Studio({ close, catalog, watchlist, onToggleWatchlist, onOpen, apiKey }) {
  const [tab, set] = useState('Wrapped'),
    dialog = useRef();
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  function open(x) {
    close();
    onOpen(x);
  }
  return (
    <dialog
      className="studio"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="tools">
        <h2>My cinema</h2>
        <button onClick={close}>Close</button>
      </div>
      <div className="tools tabs">
        {['Wrapped', 'Profiles', 'Play', 'World', 'Radar', 'Friends'].map((x) => (
          <button key={x} aria-pressed={x === tab} onClick={() => set(x)}>
            {x}
          </button>
        ))}
      </div>
      <Suspense fallback={<p>Loading…</p>}>
        {tab === 'Wrapped' && <Dashboard apiKey={apiKey} />}
        {tab === 'Profiles' && <Profiles watchlist={watchlist} />}
        {tab === 'Play' && (
          <Play
            items={discover(Object.values(catalog).flat(), [], { type: 'movie' }).filter(
              (x) => x.backdrop_path,
            )}
            {...{ watchlist, onToggleWatchlist, open }}
          />
        )}
        {tab === 'World' && <World {...{ apiKey, open }} />}
        {tab === 'Radar' && <Radar />}
        {tab === 'Friends' && <Cloud watchlist={watchlist} open={open} />}
      </Suspense>
    </dialog>
  );
}
