import { useEffect, useState } from 'react';
import { seasonal, animeTitle } from '../services/anime';
export function Countdown({ air }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  if (!air?.airingAt) return null;
  const mins = Math.ceil((air.airingAt * 1000 - now) / 60000);
  return (
    <small>
      Episode {air.episode} ·{' '}
      {mins <= 0
        ? 'Scheduled time reached'
        : Math.floor(mins / 1440) + 'd ' + Math.floor((mins % 1440) / 60) + 'h ' + (mins % 60) + 'm'}
    </small>
  );
}
export function AnimeGuide({ entry, active }) {
  const [note, set] = useState('');
  const mal = entry?.idMal;
  useEffect(() => {
    set('');
    if (!mal || entry.format === 'MOVIE') return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        fetch('https://api.jikan.moe/v4/anime/' + mal + '/episodes/' + active, {
          signal: controller.signal,
        })
          .then((r) => r.json())
          .then(({ data }) => {
            if (data && !controller.signal.aborted)
              set(data.filler ? 'Filler episode' : data.recap ? 'Recap episode' : '');
          })
          .catch(() => {}),
      700,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [mal, active, entry?.format]);
  if (!entry) return null;
  return (
    <div className="tools">
      <Countdown air={entry.nextAiringEpisode} />
      {note && <strong>{note}</strong>}
      {mal && (
        <a href={'https://myanimelist.net/anime/' + mal} target="_blank" rel="noreferrer">
          MyAnimeList ↗
        </a>
      )}
      {entry.relations?.edges
        .filter((x) => x.node.type === 'MANGA' && !x.node.isAdult)
        .map(({ node }) => (
          <a key={node.id} href={'https://anilist.co/manga/' + node.id} target="_blank" rel="noreferrer">
            Manga · {animeTitle(node)}
          </a>
        ))}
    </div>
  );
}
export default function AnimeCalendar() {
  const [ranked, set] = useState(false),
    [items, show] = useState(null),
    [color, change] = useState(false);
  useEffect(() => {
    let active = true;
    show(null);
    seasonal(ranked)
      .then((data) => {
        if (active) show(data);
      })
      .catch(() => {
        if (active) show([]);
      });
    return () => {
      active = false;
    };
  }, [ranked]);
  return (
    <section className={'schedule ' + (color ? 'sakura' : '')}>
      <div className="tools">
        <button aria-pressed={!ranked} onClick={() => set(false)}>
          Airing calendar
        </button>
        <button aria-pressed={ranked} onClick={() => set(true)}>
          Season rankings
        </button>
        <button aria-pressed={color} onClick={() => change(!color)}>
          Sakura theme
        </button>
      </div>
      <div className="schedule-list">
        {items === null
          ? 'Loading AniList…'
          : items.length
            ? items.map((entry, i) => (
                <a
                  key={entry.id}
                  href={'https://anilist.co/anime/' + entry.id}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img src={entry.coverImage?.large} alt="" loading="lazy" />
                  <strong>{animeTitle(entry)}</strong>
                  {ranked ? (
                    <small>
                      #{i + 1} · {entry.averageScore || '—'}/100
                    </small>
                  ) : (
                    <>
                      <small>
                        {new Date(entry.nextAiringEpisode.airingAt * 1000).toLocaleString(undefined, {
                          weekday: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </small>
                      <Countdown air={entry.nextAiringEpisode} />
                    </>
                  )}
                </a>
              ))
            : 'No schedule available. Browse the catalog below.'}
      </div>
    </section>
  );
}
