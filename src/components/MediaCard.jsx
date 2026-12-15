import { createPortal, flushSync } from 'react-dom';
import { useAppearance } from '../useAppearance';
import Trailer from './Trailer';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Plus, Check, X, Info, Star } from 'lucide-react';
import { getMediaType } from '../services/storage';
import { isAnime } from '../services/anime';

export default function MediaCard({
  media,
  onClick,
  onPlayClick,
  inWatchlist,
  onToggleWatchlist,
  progressLabel,
  onRemoveHistory,
}) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const imgRef = useRef(null);

  const { prefs, video, blocked, preview, setPreview } = useAppearance();
  const [box, position] = useState(null);
  const delay = useRef();
  const held = useRef(false);
  const expanded = box && preview === media && !blocked;
  const cancel = () => clearTimeout(delay.current);
  const dismiss = useCallback(() => {
    cancel();
    position(null);
    setPreview((current) => (current === media ? null : current));
  }, [setPreview, media]);
  useEffect(() => cancel, []);
  useEffect(() => {
    if (!expanded) return;
    const escape = (e) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('keydown', escape);
      setPreview((current) => (current === media ? null : current));
    };
  }, [expanded, media, setPreview, dismiss]);
  function openCard(event) {
    const card = event.currentTarget;
    if (expanded && box?.touch && !event.target.closest('.floating-preview')) return;
    if (
      !document.startViewTransition ||
      document.documentElement.dataset.still === 'true' ||
      isAnime(media)
    ) {
      onClick(media);
      return;
    }
    const origin = event.target.closest('.floating-preview') || card;
    origin.style.viewTransitionName = 'selected-title';
    document.startViewTransition(() => {
      origin.style.viewTransitionName = '';
      flushSync(() => onClick(media));
    });
  }
  function hold(event) {
    if (
      !prefs.previews ||
      blocked ||
      event.pointerType !== 'touch' ||
      event.target.closest('button,.floating-preview')
    )
      return;
    cancel();
    delay.current = setTimeout(() => {
      held.current = true;
      position({ touch: true });
      setPreview(media);
    }, 500);
  }
  function enter(e) {
    if (!prefs.previews || blocked || e.pointerType !== 'mouse' || innerWidth < 768 || innerHeight < 460)
      return;
    const card = e.currentTarget;
    cancel();
    delay.current = setTimeout(() => {
      if (!card.matches(':hover') || card.closest('[inert]')) return;
      const rect = card.getBoundingClientRect();
      position({
        left: Math.max(12, Math.min(innerWidth - 352, rect.left + rect.width / 2 - 170)),
        top: Math.max(12, Math.min(innerHeight - 360, rect.top + rect.height / 2 - 170)),
      });
      setPreview(media);
    }, 420);
  }

  const title = media.title || media.name || 'Untitled';
  const voteScore = media.vote_average ? media.vote_average.toFixed(1) : 'NR';
  const releaseDate = media.release_date || media.first_air_date;
  const year = releaseDate ? releaseDate.split('-')[0] : 'N/A';
  const isTv = getMediaType(media) === 'tv';
  const type = isAnime(media) ? 'Anime' : isTv ? 'Series' : 'Movie';

  // Reset image load/error state if media backdrop changes and handle cached images
  useEffect(() => {
    setImgError(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setImgLoaded(true);
    } else {
      setImgLoaded(false);
    }
  }, [media.backdrop_path]);

  const handlePlayClick = (e) => {
    e.stopPropagation();
    onPlayClick(media);
  };

  const handleWatchlistClick = (e) => {
    e.stopPropagation();
    onToggleWatchlist(media);
  };

  const handleRemoveClick = (e) => {
    e.stopPropagation();
    if (onRemoveHistory) onRemoveHistory(media);
  };

  const showPlaceholder = !media.backdrop_path || imgError;

  return (
    <div
      onClickCapture={(e) => {
        if (held.current) {
          held.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onPointerDown={(e) => {
        held.current = false;
        hold(e);
      }}
      onPointerCancel={cancel}
      onPointerUp={cancel}
      onContextMenu={(e) => {
        if (prefs.previews && e.nativeEvent.pointerType === 'touch') e.preventDefault();
      }}
      onPointerEnter={enter}
      onPointerLeave={() => {
        cancel();
        if (expanded && !box.touch) dismiss();
      }}
      onClick={openCard}
      className="movie-card"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) onClick(media);
      }}
    >
      {expanded &&
        createPortal(
          <>
            {box.touch && (
              <button
                className="sheet-dismiss"
                aria-label="Dismiss preview"
                onClick={(e) => {
                  e.stopPropagation();
                  dismiss();
                }}
              />
            )}
            <article
              className="floating-preview"
              style={box.touch ? { bottom: 16, left: '50%', translate: '-50% 0' } : box}
            >
              <div className="preview-art">
                {!showPlaceholder && (
                  <img alt="" src={'https://image.tmdb.org/t/p/w500' + media.backdrop_path} />
                )}
                {video && prefs.quality === 'High' && prefs.autoplay && <Trailer small media={media} />}
              </div>
              <div className="preview-copy">
                <strong>{title}</strong>
                <div>
                  <Star size={13} fill="#fbbf24" color="#fbbf24" /> {voteScore} · {year} · {type}
                </div>
                <p>{media.overview}</p>
                <footer>
                  <button onClick={handlePlayClick}>
                    <Play size={15} />
                    {progressLabel ? 'Resume' : 'Play'}
                  </button>
                  <button
                    aria-label={inWatchlist ? 'Remove from My List' : 'Add to My List'}
                    onClick={handleWatchlistClick}
                  >
                    {inWatchlist ? <Check /> : <Plus />}
                  </button>
                  <button aria-label="More Info">
                    <Info />
                  </button>
                  {onRemoveHistory && (
                    <button aria-label="Remove from Continue Watching" onClick={handleRemoveClick}>
                      <X />
                    </button>
                  )}
                </footer>
              </div>
            </article>
          </>,
          document.body,
        )}
      {/* Progress or Type Top Badge */}
      {progressLabel ? (
        <span className="card-progress-badge">{progressLabel}</span>
      ) : (
        <span className="card-type-badge">{type}</span>
      )}

      {/* Subtle Rating Pill */}
      {!onRemoveHistory && (
        <span className="card-rating-pill">
          <Star size={9} fill="#fbbf24" color="#fbbf24" />
          <span>{voteScore}</span>
        </span>
      )}

      {/* Optional Remove History Button */}
      {onRemoveHistory && (
        <button
          type="button"
          onClick={handleRemoveClick}
          className="card-remove-btn"
          title="Remove from Continue Watching"
          aria-label="Remove from Continue Watching"
        >
          <X size={12} />
        </button>
      )}

      {/* Background card content */}
      {showPlaceholder ? (
        <div className="card-placeholder">
          <div className="card-placeholder-header">
            <span className="card-placeholder-logo">ARTENGUS</span>
            <span className="card-placeholder-tag">{isTv ? 'SERIES' : 'FILM'}</span>
          </div>
          <p className="card-placeholder-title">{title}</p>
          <div className="card-placeholder-footer">
            <span>{type}</span>
            <span>{year}</span>
          </div>
        </div>
      ) : (
        <>
          {!imgLoaded && <div className="card-skeleton netflix-skeleton" />}

          <img
            ref={imgRef}
            src={`https://image.tmdb.org/t/p/w500${media.backdrop_path}`}
            alt={title}
            className="card-img"
            style={{ opacity: imgLoaded ? 1 : 0 }}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            loading="lazy"
            decoding="async"
          />
          <div className="card-bottom-title-bar">
            <span>{title}</span>
          </div>
        </>
      )}

      {/* Slide-Up Hover Overlay */}
      <div className="card-hover-overlay">
        <p className="card-hover-title">{title}</p>

        <div className="card-hover-meta">
          <span className="match">
            {type} · ★ {voteScore}
          </span>
          <span>{year}</span>
        </div>

        <div className="card-hover-actions">
          <button type="button" onClick={handlePlayClick} className="btn-card-play">
            <Play size={10} fill="#000" color="#000" />
            <span>{progressLabel ? 'Resume' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={handleWatchlistClick}
            className={`btn-card-circle ${inWatchlist ? 'active' : ''}`}
            title={inWatchlist ? 'Remove from My List' : 'Add to My List'}
            aria-label={inWatchlist ? 'Remove from My List' : 'Add to My List'}
          >
            {inWatchlist ? <Check size={11} /> : <Plus size={11} />}
          </button>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onClick(media);
            }}
            className="btn-card-circle"
            title="More Info"
            aria-label="More Info"
          >
            <Info size={11} />
          </button>
        </div>
      </div>
    </div>
  );
}
