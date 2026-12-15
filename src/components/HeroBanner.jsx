import { useAppearance } from '../useAppearance';
import Trailer from './Trailer';
import { api } from '../services/api';
import React, { useState, useEffect, useRef } from 'react';
import { Play, Info, Plus, Check, ChevronLeft, ChevronRight, Star, Sparkles, Pause } from 'lucide-react';
import { getMediaType, isSameMedia } from '../services/storage';
import { isAnime } from '../services/anime';

export default function HeroBanner({
  items = [],
  onPlay,
  onInfoClick,
  watchlist = [],
  onToggleWatchlist,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [imgErrorIds, setImgErrorIds] = useState({});

  const slides = items.slice(0, 5);

  useEffect(() => {
    setActiveIndex(0);
  }, [items]);

  const media = slides[activeIndex] || slides[0];
  const { setHero, blocked, preview, still, video, prefs, apiKey } = useAppearance();
  const section = useRef(null),
    start = useRef(null);
  const [visible, show] = useState(false);
  const [logo, setLogo] = useState(null);
  const [previous, setPrevious] = useState(null);
  const hasMedia = Boolean(media);
  const running = visible && !blocked && !preview && !isPaused && !still;
  const autoplay = video && prefs.autoplay;
  const duration = autoplay ? 28000 : 9000;
  useEffect(() => {
    if (!section.current) return;
    const observer = new IntersectionObserver(([entry]) => show(entry.intersectionRatio >= 0.25), {
      threshold: 0.25,
    });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, [hasMedia]);
  useEffect(() => {
    if (!media) return;
    setHero(media);
    let active = true;
    setLogo(null);
    api.artwork(getMediaType(media), media.id, apiKey).then((path) => {
      if (active) setLogo(path);
    });
    return () => {
      active = false;
      setHero(null);
    };
  }, [media, setHero, apiKey]);
  useEffect(() => {
    if (!running || slides.length < 2) return;
    const timer = setTimeout(() => setActiveIndex((i) => (i + 1) % slides.length), duration);
    return () => clearTimeout(timer);
  }, [running, activeIndex, slides.length, duration]);
  const path = slides[(activeIndex + 1) % slides.length]?.backdrop_path;
  useEffect(() => {
    if (path && running && !navigator.connection?.saveData)
      new Image().src = 'https://image.tmdb.org/t/p/w1280' + path;
  }, [path, running]);
  if (!media) return null;
  const title = media.title || media.name || 'Untitled';
  const overview = media.overview || 'No synopsis available.';
  const voteScore = media.vote_average ? media.vote_average.toFixed(1) : 'NR';
  const releaseDate = media.release_date || media.first_air_date;
  const year = releaseDate ? releaseDate.split('-')[0] : 'N/A';

  const hasValidBackdrop = media.backdrop_path && !imgErrorIds[media.id];
  const backdropUrl = hasValidBackdrop ? `https://image.tmdb.org/t/p/w1280${media.backdrop_path}` : null;

  const isTv = getMediaType(media) === 'tv';
  const typeLabel = isAnime(media) ? 'Anime' : isTv ? 'TV Series' : 'Movie';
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
      ref={section}
      aria-label="Featured titles"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') handlePrev();
        if (e.key === 'ArrowRight') handleNext();
      }}
      onTouchStart={(e) => {
        start.current = e.touches[0];
      }}
      onTouchEnd={(e) => {
        const end = e.changedTouches[0];
        if (!start.current) return;
        const dx = end.clientX - start.current.clientX;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(end.clientY - start.current.clientY)) {
          if (dx < 0) handleNext();
          else handlePrev();
        }
      }}
    >
      {/* Backdrop Image or Rich Ambient Fallback */}
      {previous && previous !== backdropUrl && backdropUrl && (
        <img className="hero-bg-img" src={previous} alt="" />
      )}
      {backdropUrl ? (
        <img
          key={media.id}
          src={backdropUrl}
          fetchPriority="high"
          onAnimationEnd={(event) => {
            if (event.animationName === 'reveal') setPrevious(backdropUrl);
          }}
          alt={title}
          className="hero-bg-img current-art"
          onError={() => setImgErrorIds((prev) => ({ ...prev, [media.id]: true }))}
        />
      ) : (
        <div className="hero-bg-fallback" />
      )}

      {/* Dynamic Ambient Gradient Shadow Mask */}
      {running && autoplay && <Trailer key={'video-' + media.id} media={media} />}
      <div className="hero-overlay-mask" />
      <div className="hero-ambient-glow" />

      {/* Info Content Panel */}
      <div key={`panel-${media.id}`} className="hero-content-panel">
        <div className="hero-eyebrow">
          <Sparkles size={12} />
          <span>In the spotlight</span>
        </div>

        <h1 className="hero-title">
          {logo ? (
            <img
              className="title-art"
              src={'https://image.tmdb.org/t/p/w500' + logo}
              alt={title}
              onError={() => setLogo(null)}
            />
          ) : (
            title
          )}
        </h1>
        <div className="hero-meta-row">
          <span className="hero-spotlight-pill">
            <Star size={11} fill="#fbbf24" color="#fbbf24" />
            <span>{voteScore}</span>
          </span>
          <span className="hero-meta-year">{year}</span>
          <span className="hero-meta-badge type-tag">{typeLabel}</span>
        </div>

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
      {(slides.length > 1 || autoplay) && (
        <div className="hero-carousel-controls">
          <button
            type="button"
            onClick={handlePrev}
            className="hero-carousel-arrow"
            aria-label="Previous featured title"
          >
            <ChevronLeft size={16} />
          </button>

          {!still && (
            <button
              className="hero-carousel-arrow"
              aria-label={isPaused ? 'Resume preview' : 'Pause preview'}
              onClick={() => setIsPaused(!isPaused)}
            >
              {isPaused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          )}
          <div
            className="hero-carousel-dots"
            style={{ '--duration': duration + 'ms' }}
            data-running={running}
          >
            {slides.map((slide, idx) => (
              <button
                type="button"
                title={slide.title || slide.name}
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
