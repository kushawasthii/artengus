import React, { useState, useEffect, useCallback } from 'react';
import {
  Play,
  Info,
  Plus,
  Check,
  ChevronUp,
  ChevronDown,
  Film,
  Star,
  Clapperboard,
} from 'lucide-react';
import { api } from '../services/api';
import { PLAYER_SANDBOX } from '../services/embed';
import { getMediaType, isSameMedia } from '../services/storage';

export default function ClipsView({
  clip,
  update,
  items = [],
  apiKey,
  onPlayMedia,
  onInfoClick,
  watchlist = [],
  onToggleWatchlist,
}) {
  const [clips, setClips] = useState([]);
  const [loading, setLoading] = useState(true);
  const activeIdx = Math.max(0, clips.findIndex(entry => entry.video.key === clip));
  const setActiveIdx = useCallback(idx => update({ clip: clips[idx].video.key }, true), [clips, update]);

  useEffect(() => {
    let active = true;
    async function loadClips() {
      if (!items.length) {
        setClips([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const feed = await api.getClipsFeed(items, apiKey);
        if (active) {
          setClips(feed);
        }
      } catch (err) {
        console.error('Error loading clips feed:', err);
        if (active) setClips([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadClips();
    return () => {
      active = false;
    };
  }, [items, apiKey]);

  useEffect(() => {
    if (clips.length <= 1) return;
    const handleKeys = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx(Math.min(clips.length - 1, activeIdx + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx(Math.max(0, activeIdx - 1));
      }
    };
    window.addEventListener('keydown', handleKeys);
    return () => window.removeEventListener('keydown', handleKeys);
  }, [clips, activeIdx, setActiveIdx]);

  const current = clips[activeIdx];

  if (loading) {
    return (
      <div className="clips-page">
        <div className="clips-header">
          <div className="browse-title-group">
            <Clapperboard size={22} style={{ color: 'var(--accent-red)' }} />
            <div>
              <h1 className="browse-title">Clips &amp; Trailers</h1>
              <p className="browse-subtitle">Swipe through official trailers and jump straight into streaming</p>
            </div>
          </div>
        </div>
        <div className="clips-stage">
          <div className="clips-player-card netflix-skeleton" style={{ minHeight: '460px' }} />
        </div>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="clips-page">
        <div className="empty-state-card">
          <Film size={36} style={{ color: 'var(--accent-red)' }} />
          <h3 style={{ color: '#fff', fontSize: '1rem', fontWeight: '800' }}>
            No trailers available right now
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Browse Movies, TV Series, or Anime tabs to start streaming directly.
          </p>
        </div>
      </div>
    );
  }

  const { media, video } = current;
  const title = media.title || media.name || 'Untitled';
  const isTv = getMediaType(media) === 'tv';
  const inList = watchlist.some((w) => isSameMedia(w, media));
  const voteScore = media.vote_average ? media.vote_average.toFixed(1) : '8.5';
  const releaseDate = media.release_date || media.first_air_date;
  const year = releaseDate ? releaseDate.split('-')[0] : 'N/A';

  return (
    <div className="clips-page">
      <div className="clips-header">
        <div className="browse-title-group">
          <Clapperboard size={22} style={{ color: 'var(--accent-red)' }} />
          <div>
            <h1 className="browse-title">Clips &amp; Trailers</h1>
            <p className="browse-subtitle">
              Use ↑ / ↓ arrows or click next to preview trailers and stream instantly
            </p>
          </div>
        </div>
        <span className="row-count">
          Clip {activeIdx + 1} of {clips.length}
        </span>
      </div>

      <div className="clips-layout">
        {/* Main Theater Reel */}
        <div className="clips-stage">
          <div className="clips-player-card">
            <div className="clips-video-wrap">
              <iframe
                sandbox={PLAYER_SANDBOX}
                key={video.key}
                src={`https://www.youtube.com/embed/${video.key}?autoplay=1&rel=0&modestbranding=1`}
                title={`${title} — ${video.name}`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="clips-iframe"
              />
            </div>

            <div className="clips-info-bar">
              <div className="clips-meta-col">
                <div className="hero-meta-row" style={{ fontSize: '0.76rem' }}>
                  <span className="hero-spotlight-pill">
                    <Star size={10} fill="#fbbf24" color="#fbbf24" />
                    <span>{voteScore}</span>
                  </span>
                  <span className="hero-meta-badge type-tag">{isTv ? 'TV Series' : 'Movie'}</span>
                  <span className="hero-meta-badge">{video.type || 'Trailer'}</span>
                  <span style={{ color: 'var(--text-muted)' }}>{year}</span>
                </div>

                <h2 className="clips-title">{title}</h2>
                <p className="clips-overview">{media.overview || video.name}</p>
              </div>

              <div className="clips-action-col">
                <button
                  type="button"
                  onClick={() => onPlayMedia(media)}
                  className="btn-main-play"
                  style={{ padding: '10px 20px', fontSize: '0.86rem' }}
                >
                  <Play size={16} fill="#000" color="#000" />
                  <span>Stream Full Title</span>
                </button>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => onInfoClick(media)}
                    className="btn-main-info"
                    style={{ padding: '9px 14px', fontSize: '0.8rem', flex: 1 }}
                  >
                    <Info size={15} />
                    <span>Details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWatchlist(media)}
                    className={`btn-main-circle ${inList ? 'active' : ''}`}
                    title={inList ? 'Remove from My List' : 'Add to My List'}
                    aria-label={inList ? 'Remove from My List' : 'Add to My List'}
                  >
                    {inList ? <Check size={16} /> : <Plus size={16} />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Vertical Navigation Controls */}
          <div className="clips-nav-rail">
            <button
              type="button"
              disabled={activeIdx === 0}
              onClick={() => setActiveIdx(Math.max(0, activeIdx - 1))}
              className="clips-rail-btn"
              title="Previous Clip (↑)"
              aria-label="Previous Clip"
            >
              <ChevronUp size={20} />
            </button>
            <button
              type="button"
              disabled={activeIdx >= clips.length - 1}
              onClick={() => setActiveIdx(Math.min(clips.length - 1, activeIdx + 1))}
              className="clips-rail-btn"
              title="Next Clip (↓)"
              aria-label="Next Clip"
            >
              <ChevronDown size={20} />
            </button>
          </div>
        </div>

        {/* Up Next Queue Strip */}
        <aside className="clips-queue custom-scrollbar">
          <p className="clips-queue-heading">Up Next</p>
          {clips.map((entry, idx) => {
            const mTitle = entry.media.title || entry.media.name;
            const isActive = idx === activeIdx;
            return (
              <button
                type="button"
                key={`${entry.media.id}-${entry.video.key}`}
                onClick={() => setActiveIdx(idx)}
                className={`clips-queue-item ${isActive ? 'active' : ''}`}
              >
                <div className="clips-queue-thumb">
                  {entry.media.backdrop_path ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w300${entry.media.backdrop_path}`}
                      alt={mTitle}
                    />
                  ) : (
                    <span>#{idx + 1}</span>
                  )}
                </div>
                <div className="clips-queue-meta">
                  <p className="clips-queue-title">{mTitle}</p>
                  <p className="clips-queue-sub">{entry.video.name}</p>
                </div>
              </button>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
