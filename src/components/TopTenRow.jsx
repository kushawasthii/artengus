import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Play, Plus, Check, Flame } from 'lucide-react';
import { getMediaType, isSameMedia } from '../services/storage';

export default function TopTenRow({
  title = 'Top 10 Today',
  items = [],
  onMediaClick,
  onPlayClick,
  watchlist = [],
  onToggleWatchlist,
}) {
  const trackRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [imgErrors, setImgErrors] = useState({});

  const topTen = items.slice(0, 10);

  const updateScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateScroll();
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => window.removeEventListener('resize', updateScroll);
  }, [items, updateScroll]);

  if (topTen.length === 0) return null;

  const scroll = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({
      left: dir === 'left' ? el.scrollLeft - el.clientWidth * 0.75 : el.scrollLeft + el.clientWidth * 0.75,
      behavior: 'smooth',
    });
  };

  return (
    <section className="row-container top-ten-section">
      <div className="row-header">
        <h2 className="row-title" onClick={() => onMediaClick(topTen[0])}>
          <span className="row-title-accent" />
          <Flame size={17} style={{ color: 'var(--accent-red-bright)' }} />
          <span>{title}</span>
        </h2>
        <span className="row-count">Ranked Today</span>
      </div>

      <div className="row-track-wrapper">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scroll('left')}
            className="scroll-btn left"
            aria-label="Scroll Top 10 Left"
          >
            <ChevronLeft size={26} />
          </button>
        )}

        <div ref={trackRef} onScroll={updateScroll} className="scroll-track top-ten-track no-scrollbar">
          {topTen.map((item, idx) => {
            const type = getMediaType(item);
            const itemTitle = item.title || item.name || 'Untitled';
            const inList = watchlist.some((w) => isSameMedia(w, item));
            const posterPath = item.poster_path || item.backdrop_path;
            const imgFailed = imgErrors[`${type}-${item.id}`];

            return (
              <div
                key={`top10-${type}-${item.id}`}
                className="top-ten-card"
                onClick={() => onMediaClick(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onMediaClick(item)}
              >
                <span className="top-ten-rank" aria-hidden="true">
                  {idx + 1}
                </span>

                <div className="top-ten-poster-box">
                  {posterPath && !imgFailed ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w342${posterPath}`}
                      alt={itemTitle}
                      className="top-ten-poster-img"
                      loading="lazy"
                      onError={() =>
                        setImgErrors((prev) => ({ ...prev, [`${type}-${item.id}`]: true }))
                      }
                    />
                  ) : (
                    <div className="top-ten-poster-fallback">
                      <span>#{idx + 1}</span>
                      <p>{itemTitle}</p>
                    </div>
                  )}

                  <div className="top-ten-overlay">
                    <p className="top-ten-card-title">{itemTitle}</p>
                    <div className="top-ten-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onPlayClick(item)}
                        className="btn-card-play"
                        aria-label={`Play ${itemTitle}`}
                      >
                        <Play size={10} fill="#000" color="#000" />
                        <span>Play</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(item)}
                        className={`btn-card-circle ${inList ? 'active' : ''}`}
                        aria-label={inList ? 'Remove from My List' : 'Add to My List'}
                      >
                        {inList ? <Check size={11} /> : <Plus size={11} />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scroll('right')}
            className="scroll-btn right"
            aria-label="Scroll Top 10 Right"
          >
            <ChevronRight size={26} />
          </button>
        )}
      </div>
    </section>
  );
}
