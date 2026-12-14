import { useEffect, useRef, useState } from 'react';
import { X, Play } from 'lucide-react';
import { ANIME_PLAYERS, animeSelection, searchAnime } from '../services/anime';
import { getMediaType, readStorage, writeStorage } from '../services/storage';

export default function AnimePicker({ media, season, episode, episodes, current, onPick, onClose }) {
  const dialog = useRef(null);
  const movie = getMediaType(media) === 'movie';
  const key = ['artengus_anime', getMediaType(media), media.id, season].join('_');
  const [saved] = useState(() => readStorage(key, null));
  const title = media.title || media.name || '';
  const [term, setTerm] = useState(title);
  const [matches, setMatches] = useState([]);
  const [message, setMessage] = useState('');
  const [source, setSource] = useState(current?.source || 'aniflow');
  const [track, setTrack] = useState(current?.track || saved?.track || 'sub');
  const [id, setId] = useState(current?.aniId || saved?.aniId || '');
  const [seriesEpisode, setSeriesEpisode] = useState(episode);
  const [number, setNumber] = useState(current?.aniEp || Math.max(1, episode + (saved?.offset || 0)));
  const selection = animeSelection(source, id, movie ? 1 : number, track);

  useEffect(() => { dialog.current.showModal(); }, []);
  useEffect(() => {
    const text = term.trim();
    if (!text) return;
    const controller = new AbortController();
    setMessage('Searching AniList…');
    const timer = setTimeout(async () => {
      try {
        const results = await searchAnime(text, AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]));
        if (controller.signal.aborted) return;
        const year = Number((media.release_date || media.first_air_date || '').slice(0, 4));
        const preferred = results.find(item => item.startDate?.year === year &&
          (item.format === 'MOVIE') === movie &&
          [item.title.english, item.title.romaji].some(name => name?.toLowerCase() === text.toLowerCase()));
        if (season === 1 && text === title && preferred) setId(old => old || preferred.id);
        setMatches(results);
        setMessage(results.length ? '' : 'No match. Try another name or enter an AniList ID.');
      } catch {
        if (!controller.signal.aborted) setMessage('AniList search unavailable. Enter the AniList ID below.');
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, movie, season, title, media.release_date, media.first_air_date]);

  function submit(event) {
    event.preventDefault();
    if (!selection) return;
    writeStorage(key, { aniId: selection.aniId, track, offset: selection.aniEp - seriesEpisode });
    onPick(selection, seriesEpisode);
  }

  return (
    <dialog ref={dialog} className="external-players anime-picker" onCancel={onClose} aria-labelledby="anime-heading">
      <button className="btn-player-icon" type="button" aria-label="Close anime players" onClick={onClose}><X size={17} /></button>
      <h2 id="anime-heading">Anime players</h2>
      <p>{title}{!movie && ` · S${season} E${seriesEpisode}`}</p>
      <form onSubmit={submit}>
        <label>Find on AniList
          <input className="netflix-input" type="search" value={term} onChange={e => {
            setTerm(e.target.value); setMatches([]); setId(''); setMessage('');
          }} />
        </label>
        {message && <small role="status">{message}</small>}
        {!!matches.length && <label>Choose the matching title or season
          <select className="netflix-input" value={matches.some(m => m.id === Number(id)) ? id : ''}
            onChange={e => setId(e.target.value)}>
            <option value="">Select a match</option>
            {matches.map(m => <option key={m.id} value={m.id}>
              {m.title.english || m.title.romaji} · {m.startDate?.year || 'TBA'} · {m.format}{m.episodes ? ' · ' + m.episodes + ' ep' : ''}
            </option>)}
          </select>
        </label>}
        {!movie && episodes?.length > 0 && <label>Series episode
          <select className="netflix-input" value={seriesEpisode} onChange={e => {
            const next = Number(e.target.value);
            setNumber(Math.max(1, Number(number) + next - seriesEpisode));
            setSeriesEpisode(next);
          }}>
            {episodes.map(ep => <option key={ep.episode_number} value={ep.episode_number}>
              {ep.episode_number}. {ep.name}
            </option>)}
          </select>
        </label>}
        <div className="anime-fields">
          <label>AniList ID
            <input className="netflix-input" type="number" min="1" max="999999999" required value={id} onChange={e => setId(e.target.value)}/>
          </label>
          {!movie && <label>Anime episode
            <input className="netflix-input" type="number" min="1" max="999999999" required value={number} onChange={e => setNumber(e.target.value)}/>
          </label>}
          <label>Audio
            <select className="netflix-input" value={track} onChange={e => setTrack(e.target.value)}>
              <option value="sub">Sub</option><option value="dub">Dub</option>
            </select>
          </label>
        </div>
        {!movie && <small>Check the episode number. Some series count continuously across seasons. Your choice is saved for this season.</small>}
        <div className="anime-options" role="group" aria-label="Anime provider">
          {ANIME_PLAYERS.map(p => <button key={p.id} type="button" className="filter-pill"
            aria-pressed={source === p.id} onClick={() => setSource(p.id)}>{p.name}</button>)}
        </div>
        {source !== 'aniflow' && <small>{source === 'anikoto' ? 'Anikoto uses MegaPlay. Some episodes may be missing.' : 'VidPlus may be offline.'} Try AniFlow if playback fails.</small>}
        <button className="btn-main-play" disabled={!selection}><Play size={15}/> Play with {ANIME_PLAYERS.find(p => p.id === source).name}</button>
      </form>
    </dialog>
  );
}
