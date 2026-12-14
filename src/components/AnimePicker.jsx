import { useEffect, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { animeTitle, searchAnime } from '../services/anime';

export default function AnimePicker({ title, activeId, onPick, onClose }) {
  const dialog = useRef(null);
  const [term, setTerm] = useState(title);
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState('');
  useEffect(() => { dialog.current.showModal(); }, []);
  useEffect(() => {
    const text = term.trim();
    if (!text || /^\d+$/.test(text)) return;
    let active = true;
    const timer = setTimeout(async () => {
      setMessage('Searching AniList…');
      try {
        const list = await searchAnime(text);
        if (active) {
          setResults(list);
          setMessage(list.length ? '' : 'No matches. Try the Japanese title or AniList ID.');
        }
      } catch {
        if (active) setMessage('Search unavailable. You can still enter an AniList ID.');
      }
    }, 320);
    return () => { clearTimeout(timer); active = false; };
  }, [term]);
  const direct = /^[1-9]\d{0,8}$/.test(term.trim());
  return (
    <dialog ref={dialog} className="external-players anime-picker" onCancel={onClose} aria-label="Match on AniList">
      <button className="btn-player-icon" aria-label="Close search" onClick={onClose}><X size={17} /></button>
      <h2>Match on AniList</h2>
      <p>Pick the series, season or film you want to watch.</p>
      <label className="match-search"><Search size={17} />
        <input autoFocus type="search" aria-label="Anime title or AniList ID" placeholder="Anime title or AniList ID"
          value={term} onChange={event => { setTerm(event.target.value); setResults([]); setMessage(''); }} />
      </label>
      {message && <p role="status">{message}</p>}
      <div className="match-results">
        {direct && <button onClick={() => onPick(Number(term))}>Use AniList #{term}</button>}
        {results.map(item => (
          <button key={item.id} onClick={() => onPick(item.id)} aria-pressed={activeId === item.id}>
            <img src={item.coverImage.large} alt="" loading="lazy" />
            <span>{animeTitle(item)}<small>{[item.startDate?.year, item.format, item.episodes && item.episodes + ' ep', '#' + item.id].filter(Boolean).join(' · ')}</small></span>
            {activeId === item.id && <Check size={16}/>}
          </button>
        ))}
      </div>
    </dialog>
  );
}
