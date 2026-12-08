import React, { useState, useEffect } from 'react';
import { Play, Info, Plus, Check, ChevronLeft, ChevronRight, Star, Sparkles } from 'lucide-react';
import { getMediaType, isSameMedia } from '../services/storage';

export default function HeroBanner({ items = [], onPlay, onInfoClick, watchlist = [], onToggleWatchlist }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [imgErrorIds, setImgErrorIds] = useState({});

  const slides = items.slice(0, 5);

  useEffect(() => {
    setActiveIndex(0);
  }, [items]);

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [slides.length, isPaused]);

  if (slides.length === 0) return null;

  const media = slides[activeIndex] || slides[0];
  const title = media.title || media.name || 'Untitled';
  const overview = media.overview || 'No synopsis available.';
  const rating = media.vote_average ? (media.vote_average * 10).toFixed(0) : '85';
  const voteScore = media.vote_average ? media.vote_average.toFixed(1) : '8.5';
  const releaseDate = media.release_date || media.first_air_date;
  const year = releaseDate ? releaseDate.split('-')[0] : 'N/A';

  const hasValidBackdrop = media.backdrop_path && !imgErrorIds[media.id];
  const backdropUrl = hasValidBackdrop
    ? `https://image.tmdb.org/t/p/original${media.backdrop_path}`
    : null;

  const isTv = getMediaType(media) === 'tv';
  const typeLabel = isTv ? 'TV Series' : 'Movie';
  const inWatchlist = watchlist.some((w) => isSameMedia(w, media));

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  return (
    <section
      className="hero-section"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Backdrop Image or Rich Ambient Fallback */}
      {backdropUrl ? (
        <img
          key={media.id}
          src={backdropUrl}
          alt={title}
          className="hero-bg-img animate-fade-in"
          onError={() => setImgErrorIds((prev) => ({ ...prev, [media.id]: true }))}
        />
      ) : (
        <div className="hero-bg-fallback" />
      )}

      {/* Dynamic Ambient Gradient Shadow Mask */}
      <div className="hero-overlay-mask" />
      <div className="hero-ambient-glow" />

      {/* Info Content Panel */}
      <div key={`panel-${media.id}`} className="hero-content-panel">
        <div className="hero-eyebrow">
          <Sparkles size={12} />
          <span>Spotlight Feature • 1Embed Multi-Server</span>
        </div>

        {/* Meta Ratings Row */}
        <div className="hero-meta-row">
          <span className="hero-spotlight-pill">
            <Star size={11} fill="#fbbf24" color="#fbbf24" />
            <span>{voteScore}</span>
          </span>
          <span className="match-tag">{rating}% Match</span>
          <span className="hero-meta-year">{year}</span>
          <span className="hero-meta-badge type-tag">{typeLabel}</span>
          <span className="hero-meta-badge">4K HDR</span>
        </div>

        {/* Big Bold Headline Title */}
        <h1 className="hero-title">{title}</h1>

        {/* Synopsis Overview Paragraph */}
        <p className="hero-overview">{overview}</p>

        {/* Action Button Row */}
        <div className="hero-button-row">
          <button type="button" onClick={() => onPlay(media)} className="btn-main-play">
            <Play size={18} fill="#000" color="#000" />
            <span>Play Now</span>
          </button>

          <button type="button" onClick={() => onInfoClick(media)} className="btn-main-info">
            <Info size={18} />
            <span>More Info</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleWatchlist(media)}
            className={`btn-main-circle ${inWatchlist ? 'active' : ''}`}
            title={inWatchlist ? 'Remove from My List' : 'Add to My List'}
            aria-label={inWatchlist ? 'Remove from My List' : 'Add to My List'}
          >
            {inWatchlist ? <Check size={18} /> : <Plus size={18} />}
          </button>
        </div>
      </div>

      {/* Carousel Controls */}
      {slides.length > 1 && (
        <div className="hero-carousel-controls">
          <button
            type="button"
            onClick={handlePrev}
            className="hero-carousel-arrow"
            aria-label="Previous featured title"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="hero-carousel-dots">
            {slides.map((slide, idx) => (
              <button
                type="button"
                key={slide.id}
                onClick={() => setActiveIndex(idx)}
                className={`hero-dot ${idx === activeIndex ? 'active' : ''}`}
                aria-label={`Show featured title ${idx + 1}`}
              />
            ))}
          </div>

          <span className="hero-slide-counter">
            {String(activeIndex + 1).padStart(2, '0')}/{String(slides.length).padStart(2, '0')}
          </span>

          <button
            type="button"
            onClick={handleNext}
            className="hero-carousel-arrow"
            aria-label="Next featured title"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
