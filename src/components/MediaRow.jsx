import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MediaCard from './MediaCard';
import { getMediaType, isSameMedia } from '../services/storage';

export default function MediaRow({
  title,
  items,
  onMediaClick,
  onPlayClick,
  watchlist,
  onToggleWatchlist,
  isHistoryRow = false,
  onRemoveHistory,
}) {
  const rowRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons, { passive: true });
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [items, updateScrollButtons]);

  if (!items || items.length === 0) return null;

  const scroll = (direction) => {
    if (rowRef.current) {
      const { scrollLeft, clientWidth } = rowRef.current;
      const scrollTo =
        direction === 'left'
          ? scrollLeft - clientWidth * 0.8
          : scrollLeft + clientWidth * 0.8;

      rowRef.current.scrollTo({
        left: scrollTo,
        behavior: 'smooth',
      });
    }
  };

  return (
    <section className="row-container">
      <div className="row-header">
        <h2 className="row-title" onClick={() => onMediaClick(items[0])}>
          <span className="row-title-accent" />
          <span>{title}</span>
        </h2>
        <span className="row-count">{items.length} titles</span>
      </div>

      <div className="row-track-wrapper">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scroll('left')}
            className="scroll-btn left"
            aria-label="Scroll Left"
          >
            <ChevronLeft size={26} />
          </button>
        )}

        <div
          ref={rowRef}
          onScroll={updateScrollButtons}
          className="scroll-track no-scrollbar"
        >
          {items.map((item) => {
            const type = getMediaType(item);
            const progressLabel =
              isHistoryRow && type === 'tv' && item.lastSeason
                ? item.lastAnime ? `Episode ${item.lastAnime.aniEp}` : `S${item.lastSeason} • E${item.lastEpisode || 1}`
                : isHistoryRow
                ? 'Resume'
                : null;

            return (
              <MediaCard
                key={`${type}-${item.id}`}
                media={item}
                onClick={onMediaClick}
                onPlayClick={(m) =>
                  onPlayClick(m, m.lastSeason || 1, m.lastEpisode || 1)
                }
                inWatchlist={watchlist.some((w) => isSameMedia(w, item))}
                onToggleWatchlist={onToggleWatchlist}
                progressLabel={progressLabel}
                onRemoveHistory={isHistoryRow ? onRemoveHistory : undefined}
              />
            );
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scroll('right')}
            className="scroll-btn right"
            aria-label="Scroll Right"
          >
            <ChevronRight size={26} />
          </button>
        )}
      </div>
    </section>
  );
}
