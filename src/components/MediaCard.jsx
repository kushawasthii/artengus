import React, { useState, useEffect, useRef } from 'react';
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
    <div onClick={() => onClick(media)} className="movie-card" tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter' && e.target === e.currentTarget) onClick(media); }}>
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
          <span className="match">{type}</span>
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
            onClick={(event) => { event.stopPropagation(); onClick(media); }}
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

