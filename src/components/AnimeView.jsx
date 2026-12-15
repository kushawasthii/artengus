import {AnimeGuide} from './AnimeCalendar';
import {privateMode,scoped} from '../services/library';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { preconnect } from 'react-dom';
import { anikotoLink } from '../services/anime';
import { ArrowLeft, ArrowRight, Captions, Check, ChevronLeft, ChevronRight, ExternalLink, Film, Link2, ListVideo, Mic, Play, Plus, RotateCw, Search, Star, X } from 'lucide-react';
import { animeEntry, animeTitle, airedEpisodes, animeUrl, searchAnime, matchAnime, ANIME_PLAYERS } from '../services/anime';
import { getMediaType, readStorage, writeStorage } from '../services/storage';
import { PLAYER_SANDBOX } from '../services/embed';
import { api } from '../services/api';
import AnimePicker from './AnimePicker';
import './anime.css';

const pageOf = episode => Math.floor((episode - 1) / 100);
const padded = n => String(n).padStart(3, '0');

function EpisodeGrid({ count, active, ongoing, filter, onFilter, onChoose }) {
  const grid = useRef(null);
  const [jump, setJump] = useState('');
  const [page, setPage] = useState(pageOf(active));
  const first = page === -1 ? 1 : page * 100 + 1;
  const last = page === -1 ? count : Math.min(count, first + 99);
  useEffect(() => {
    setPage(previous => previous === -1 ? -1 : pageOf(active));
  }, [active]);
  useLayoutEffect(() => {
    const box = grid.current;
    const tile = box.children[active - first];
    box.scrollTop = tile ? Math.max(0, tile.offsetTop - box.clientHeight / 2) : 0;
  }, [active, first, last]);
  function choose(n) {
    if (page !== -1) setPage(pageOf(n));
    onChoose(n);
  }
  return (
    <section className="episodes-panel">
      <header><ListVideo size={19} /><h2>Episodes</h2><span>{ongoing && 'Ongoing · '}{count.toLocaleString('en-US')}</span></header>
      <div className="ep-tools">
        <select aria-label="Audio options" value={filter} onChange={event => onFilter(event.target.value)}>
          <option value="both">Sub &amp; Dub</option>
          <option value="sub">Sub</option>
          <option value="dub">Dub</option>
        </select>
        <select aria-label="Episode range" value={page} onChange={event => setPage(Number(event.target.value))}>
          {Array.from({ length: Math.ceil(count / 100) }, (_, i) =>
            <option value={i} key={i}>{padded(i * 100 + 1)}–{padded(Math.min(count, (i + 1) * 100))}</option>)}
          {(count > 100 || ongoing) && <option value="-1">{ongoing ? '001–Ongoing' : 'All episodes'}</option>}
        </select>
        <form onSubmit={event => { event.preventDefault(); choose(Number(jump)); setJump(''); }}>
          <input required type="number" inputMode="numeric" min="1" max={count} placeholder="Find #" aria-label="Go to episode"
            value={jump} onChange={event => setJump(event.target.value)} />
          <button aria-label="Play episode number"><ArrowRight size={16} /></button>
        </form>
      </div>
      <div className="number-grid custom-scrollbar" ref={grid}>
        {Array.from({ length: last - first + 1 }, (_, i) => first + i).map(n =>
          <button key={n} aria-label={'Episode ' + n} aria-current={active === n ? 'true' : undefined}
            onClick={() => choose(n)}>{n}</button>)}
      </div>
    </section>
  );
}

export default function AnimeView({ media, player, onClose, onPlay, changeAnime, onProgressUpdate, watchlist, onToggleWatchlist, apiKey }) {
  const movie = getMediaType(media) === 'movie';
  const title = media.title || media.name || '';
  const season = player?.season || 1;
  const current = player?.anime;
  const playing = Boolean(player);
  const view = useRef(null);
  const key = [scoped('artengus_anime'), getMediaType(media), media.id, season].join('_');
  const [saved] = useState(() => readStorage(key, {}) || {});
  const [chosen, setChosen] = useState(current?.aniId || saved.aniId);
  const [entry, setEntry] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [picker, setPicker] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reload, setReload] = useState(0);
  const frame = useRef(null);
  const [slow, setSlow] = useState(false);
  const [video, setVideo] = useState(null);
  const [trailer, setTrailer] = useState(false);
  const [provider, setProvider] = useState(current?.source || ANIME_PLAYERS.find(p => p.id === saved.source)?.id || ANIME_PLAYERS[0].id);
  const [audio, setAudio] = useState(current?.track || (saved.track === 'dub' ? 'dub' : 'sub'));
  const source = current?.source || provider;
  const host = ANIME_PLAYERS.find(p => p.id === source).origin;
  preconnect(host);
  const track = current?.track || audio;
  const [filter, setFilter] = useState(() => saved.filter === track ? track : 'both');
  const count = airedEpisodes(entry);
  const film = entry ? entry.format === 'MOVIE' : movie;
  const number = film ? 1 : current?.aniEp || player?.episode || (chosen === saved.aniId && saved.last) || 1;
  const active = count && number > count ? 1 : number;
  const mapped = entry?.id || chosen;
  const selection = { source, aniId: mapped, aniEp: active, track };
  const label = animeTitle(entry) || title;
  const img = media.backdrop_path ? 'https://image.tmdb.org/t/p/w1280' + media.backdrop_path : entry?.bannerImage;
  const poster = entry?.coverImage?.large || (media.poster_path && 'https://image.tmdb.org/t/p/w342' + media.poster_path);
  const parts = entry?.relations?.edges.filter(e => ['PREQUEL','SEQUEL'].includes(e.relationType) &&
    e.node.type === 'ANIME' && !e.node.isAdult && (e.node.format === 'MOVIE') === film) || [];

  useEffect(() => {
    if (!chosen && !title) return;
    let live = true;
    async function load() {
      setError('');
      try {
        let id = chosen;
        if (!id) {
          const results = await searchAnime(title);
          let match = matchAnime(results, media, movie);
          const native = media.original_title || media.original_name;
          if (!match && native && native !== title) match = matchAnime(await searchAnime(native), media, movie);
          if (!match || (season > 1 && !chosen)) {
            if (live) setError('Choose the matching AniList entry to see its episodes.');
            return;
          }
          id = match.id;
          // The search result already identifies the episode range for most shows.
          // Don't wait for artwork, relations or the complete schedule to play.
          if (live && airedEpisodes(match)) setEntry(match);
        }
        const data = await animeEntry(id);
        if (live) setEntry(data);
      } catch {
        if (live) setError('Could not load the AniList episode list. Retry or choose another match.');
      }
    }
    load();
    return () => { live = false; };
  }, [chosen, title, media, movie, season, attempt]);

  useEffect(() => {
    if (player) return;
    let live = true;
    api.getVideos(getMediaType(media), media.id, apiKey).then(items => {
      if (live) setVideo(items?.[0]);
    });
    return () => { live = false; };
  }, [apiKey, media, player]);

  const select = (next) => {
    const choice = { ...selection, ...next };
    if (player) changeAnime(choice);
    else { setProvider(choice.source); setAudio(choice.track); }
  };
  const play = ep => {
    const choice = { ...selection, aniEp: ep };
    if (player) {
      view.current.scrollTop = 0;
      changeAnime(choice);
    } else onPlay(media, season, ep, choice);
  };
  const chooseEntry = id => {
    setPicker(false);
    setTrailer(false);
    if (entry?.id === id) return;
    setEntry(null);
    setChosen(id);
    setAttempt(n => n + 1);
    if (player) changeAnime({ source, aniId: id, aniEp: 1, track });
  };

  useEffect(() => {
    if (playing && !current && chosen && !entry) {
      changeAnime({ source, aniId: chosen, aniEp: active, track });
      return;
    }
    if (!entry || !count) return;
    if (playing && (!current || current.aniEp !== active)) {
      changeAnime({ source, aniId: entry.id, aniEp: active, track });
      return;
    }
    if(!privateMode())writeStorage(key, { aniId: entry.id, source, track, filter, last: active });
    if (playing && title && current) onProgressUpdate(media, season, active, current);
  }, [entry, chosen, count, current, active, track, filter, source, key, title, media, season, playing, changeAnime, onProgressUpdate]);

  const canPlay = Boolean(count && entry);
  const frameUrl = current && (canPlay || (!entry && chosen === current.aniId)) ? animeUrl(current) : null;
  const frameKey = frameUrl + ':' + reload;
  useLayoutEffect(() => {
    setSlow(false);
    if (!frameUrl) return;
    const timer = setTimeout(() => setSlow(true), 8000);
    function status(event) {
      if (event.source !== frame.current?.contentWindow || event.origin !== host) return;
      const msg = event.data;
      if (source === 'aniembed' && msg?.source === 'aniembed' && msg.type === 'event') {
        if (!['ready', 'playing', 'error'].includes(msg.name)) return;
        clearTimeout(timer);
        setSlow(msg.name === 'error');
      } else if (source === 'xxiku' && msg?.source === 'embed-api' && msg.type === 'ready') {
        clearTimeout(timer);
        setSlow(msg.online === 0);
      }
    }
    window.addEventListener('message', status);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('message', status);
    };
  }, [frameUrl, frameKey, host, source]);

  return (
    <div ref={view} className={'anime-view custom-scrollbar' + (player ? ' is-playing' : '')}>
      {picker && <AnimePicker title={title} activeId={mapped} onPick={chooseEntry} onClose={() => setPicker(false)} />}
      <div className="anime-art">{img && <img src={img} alt="" />}</div>
      <div className="anime-layout">
        <header className="anime-top">
          <button onClick={onClose} aria-label="Back to browsing"><ArrowLeft size={18}/> Back</button>
          <span>ARTENGUS <b>/</b> ANIME</span>
          <button onClick={async () => {
            try { await navigator.clipboard.writeText(location.href); setCopied(true); }
            catch { window.prompt('Copy link', location.href); }
          }}>{copied ? <Check size={15}/> : <Link2 size={15}/>} {copied ? 'Copied' : 'Share'}</button>
        </header>
        <div className="anime-content">
          <div className="anime-main">
            {player || trailer ? <>
              <div className="anime-screen">
                {frameUrl || trailer ? <iframe key={frameKey} title={label} sandbox={PLAYER_SANDBOX}
                  ref={frame}
                  src={trailer ? 'https://www.youtube.com/embed/' + video.key + '?autoplay=1' : frameUrl}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
                  referrerPolicy={trailer ? 'strict-origin-when-cross-origin' : 'no-referrer'} />
                  : <span>{error || (entry ? 'No aired episodes found.' : 'Loading AniList…')}</span>}
                {trailer && <button aria-label="Close trailer" onClick={() => setTrailer(false)}><X size={18}/></button>}
              </div>
              <div className="anime-now">
                <div><small>{film ? 'Anime film' : 'Episode ' + active + (count ? ' of ' + count : '')}</small><h1>{label}</h1></div>
                {player && !film && <div className="ep-steps">
                  <button disabled={!canPlay || active <= 1} aria-label="Previous Episode" onClick={() => play(active - 1)}><ChevronLeft size={18}/></button>
                  <button disabled={!canPlay || active >= count} aria-label="Next Episode" onClick={() => play(active + 1)}>Next <ChevronRight size={18}/></button>
                </div>}
              </div>
            </> : <div className="anime-intro">
              {poster && <img src={poster} alt="" />}
              <div><small>{film ? 'Anime film' : 'Anime series'} · {entry?.startDate?.year || (media.first_air_date || media.release_date || '').slice(0,4)}</small>
                <h1>{label}</h1>
                <div className="anime-stats">
                  {entry?.averageScore && <span><Star size={14} fill="currentColor"/> {entry.averageScore / 10}</span>}
                  {count > 0 && !film && <span>{count.toLocaleString('en-US')} episodes</span>}
                  {entry?.duration && <span>{entry.duration} min</span>}
                  {entry?.status === 'RELEASING' && <span>Ongoing</span>}
                </div>
                <p>{entry?.genres?.slice(0,4).join(' · ')}</p>
              </div>
            </div>}
            {!player && <div className="anime-actions">
              <button className="anime-play" disabled={!canPlay} onClick={() => play(active)}><Play size={16} fill="currentColor"/>
                {film ? 'Play film' : (active > 1 ? 'Resume E' : 'Play episode ') + active}</button>
              <button onClick={() => onToggleWatchlist(media)}>{watchlist ? <Check size={17}/> : <Plus size={17}/>} My List</button>
              {video && <button onClick={() => setTrailer(!trailer)}><Film size={17}/> Trailer</button>}
            </div>}
            <section className="anime-controls" aria-label="Audio and servers">
              <div className="anime-servers">
                {['sub','dub'].filter(t => film || filter === 'both' || filter === t).map(t =>
                  <div className="anime-source" key={t}>
                    <span>{t === 'sub' ? <Captions size={16}/> : <Mic size={16}/>}{t}</span>
                    {ANIME_PLAYERS.map(p => <button key={p.id} aria-label={p.name + ' ' + t}
                      aria-pressed={source === p.id && track === t}
                      onClick={() => select({ source: p.id, track: t })}>
                      <Play size={12} fill="currentColor"/>{p.name}
                    </button>)}
                  </div>)}
              </div>
              {player && <button aria-label="Reload player" onClick={() => setReload(n => n + 1)}><RotateCw size={16}/></button>}
            </section>
            {player && slow && <div className="anime-retry" role="status">
              <span>Video hasn’t started?</span>
              {ANIME_PLAYERS.filter(p => p.id !== source).map(p =>
                <button key={p.id} onClick={() => select({ source: p.id })}>Try {p.name}</button>)}
            </div>}
            <AnimeGuide entry={entry} active={active}/>
            <div className="anime-mapping">
              {label && <a href={anikotoLink(mapped, active, label)}
                target="_blank" rel="noopener noreferrer">{mapped === 212888 ? 'Anikoto E' + active : 'Search Anikoto'} · External <ExternalLink size={13}/></a>}
              <button onClick={() => setPicker(true)}><Search size={15}/> {entry ? 'Change match' : 'Find on AniList'}</button>
              {entry && <a href={'https://anilist.co/anime/' + entry.id} target="_blank" rel="noopener noreferrer">AniList #{entry.id} <ExternalLink size={13}/></a>}
              {error && <button onClick={() => setAttempt(n => n + 1)}>Retry</button>}
            </div>
            {error && <p role="status">{error}</p>}
            {parts.length > 0 && <div className="anime-parts">{parts.map(({node,relationType}) =>
              <button key={node.id} onClick={() => chooseEntry(node.id)}>
                <small>{relationType === 'SEQUEL' ? 'Sequel' : 'Prequel'}</small>{animeTitle(node)}
              </button>)}</div>}
            {!player && <p className="anime-synopsis">{media.overview}</p>}
          </div>
          {!film && (count ? <EpisodeGrid key={entry.id} count={count} active={active} onChoose={play}
            ongoing={entry.status === 'RELEASING'} filter={filter} onFilter={value => {
              setFilter(value);
              if (value !== 'both') select({ track: value });
            }}/>
            : <section className="episodes-panel"><h2>Episodes</h2><p>{error || (entry ? 'No aired episodes listed.' : 'Checking AniList…')}</p></section>)}
        </div>
      </div>
    </div>
  );
}
