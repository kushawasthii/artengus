import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Navbar from './components/Navbar';
import HeroBanner from './components/HeroBanner';
import MediaRow from './components/MediaRow';
import TopTenRow from './components/TopTenRow';
import ClipsView from './components/ClipsView';
import DetailsModal from './components/DetailsModal';
import CinemaPlayer from './components/CinemaPlayer';
import SettingsModal from './components/SettingsModal';
import MediaCard from './components/MediaCard';
import {
  api,
  DEFAULT_TMDB_API_KEY,
  STREAMING_PROVIDERS,
  MOVIE_GENRES,
  TV_GENRES,
} from './services/api';
import { EMBED_SERVERS } from './services/embed';
import { readStorage, writeStorage, getMediaType, isSameMedia } from './services/storage';
import {
  Heart,
  Search,
  Film,
  Tv,
  AlertCircle,
  Play,
  Sparkles,
  Server,
  X,
} from 'lucide-react';

const ANIME_FILTERS = [
  { id: 'all', label: 'All Anime' },
  { id: 'series', label: 'Popular Series' },
  { id: 'top', label: 'Top Rated' },
  { id: 'movies', label: 'Anime Films' },
];

const SEARCH_FILTERS = [
  { id: 'all', label: 'All Results' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'TV Shows' },
];

export default function App() {
  const [currentTab, setCurrentTab] = useState('home');

  // Movies & TV Directory Filters
  const [movieGenre, setMovieGenre] = useState('all');
  const [movieSort, setMovieSort] = useState('popularity.desc');
  const [movieCatalog, setMovieCatalog] = useState([]);
  const [movieCatalogLoading, setMovieCatalogLoading] = useState(false);

  const [tvGenre, setTvGenre] = useState('all');
  const [tvSort, setTvSort] = useState('popularity.desc');
  const [tvCatalog, setTvCatalog] = useState([]);
  const [tvCatalogLoading, setTvCatalogLoading] = useState(false);

  const [animeFilter, setAnimeFilter] = useState('all');

  // Provider Hub State
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [providerItems, setProviderItems] = useState([]);
  const [providerLoading, setProviderLoading] = useState(false);

  // Search State
  const [searchFilter, setSearchFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  // Persistent User State
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem('tmdb_api_key') || DEFAULT_TMDB_API_KEY
  );
  const [watchlist, setWatchlist] = useState(
    () => readStorage('artengus_watchlist', null) ?? readStorage('vidking_watchlist', [])
  );
  const [history, setHistory] = useState(
    () => readStorage('artengus_watch_history', null) ?? readStorage('vk_watch_history', [])
  );

  // Modal & Player State
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [activePlayer, setActivePlayer] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Home Catalog Rows
  const [trending, setTrending] = useState([]);
  const [trendingMovies, setTrendingMovies] = useState([]);
  const [trendingTv, setTrendingTv] = useState([]);
  const [actionMovies, setActionMovies] = useState([]);
  const [comedyMovies, setComedyMovies] = useState([]);
  const [dramaMovies, setDramaMovies] = useState([]);
  const [sciFiMovies, setSciFiMovies] = useState([]);
  const [popularTv, setPopularTv] = useState([]);
  const [topRatedTv, setTopRatedTv] = useState([]);
  const [animeSeries, setAnimeSeries] = useState([]);
  const [topAnimeSeries, setTopAnimeSeries] = useState([]);
  const [animeMovies, setAnimeMovies] = useState([]);

  const searchInputRef = useRef(null);

  const handleSaveApiKey = (key) => {
    const clean = key.trim();
    if (clean) {
      setApiKey(clean);
      localStorage.setItem('tmdb_api_key', clean);
    } else {
      setApiKey(DEFAULT_TMDB_API_KEY);
      localStorage.removeItem('tmdb_api_key');
    }
  };

  useEffect(() => {
    writeStorage('artengus_watchlist', watchlist);
  }, [watchlist]);

  useEffect(() => {
    writeStorage('artengus_watch_history', history);
  }, [history]);

  // Fetch main catalog rows
  useEffect(() => {
    let active = true;

    async function loadAllContent() {
      setLoading(true);
      try {
        const [
          trendingData,
          topMoviesData,
          topSeriesData,
          actionData,
          comedyData,
          popTvData,
          topTvData,
          dramaData,
          sciFiData,
          animeSeriesData,
          topAnimeData,
          animeMoviesData,
        ] = await Promise.all([
          api.getTrending(apiKey),
          api.getTrendingByType('movie', apiKey),
          api.getTrendingByType('tv', apiKey),
          api.getByGenre('movie', 28, apiKey),
          api.getByGenre('movie', 35, apiKey),
          api.getPopular('tv', apiKey),
          api.getTopRated('tv', apiKey),
          api.getByGenre('movie', 18, apiKey),
          api.getByGenre('movie', 878, apiKey),
          api.getAnime('tv', 'popularity.desc', apiKey),
          api.getAnime('tv', 'vote_average.desc', apiKey),
          api.getAnime('movie', 'popularity.desc', apiKey),
        ]);

        if (!active) return;
        setTrending(trendingData || []);
        setTrendingMovies(topMoviesData || []);
        setTrendingTv(topSeriesData || []);
        setActionMovies(actionData || []);
        setComedyMovies(comedyData || []);
        setPopularTv(popTvData || []);
        setTopRatedTv(topTvData || []);
        setDramaMovies(dramaData || []);
        setSciFiMovies(sciFiData || []);
        setAnimeSeries(animeSeriesData || []);
        setTopAnimeSeries(topAnimeData || []);
        setAnimeMovies(animeMoviesData || []);
      } catch (error) {
        console.error('Error loading app content:', error);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAllContent();
    return () => {
      active = false;
    };
  }, [apiKey]);

  // Load filtered Movies catalog when genre/sort changes
  useEffect(() => {
    if (currentTab !== 'movies' || (movieGenre === 'all' && movieSort === 'popularity.desc')) {
      return;
    }
    let active = true;
    async function loadFilteredMovies() {
      setMovieCatalogLoading(true);
      try {
        const items = await api.discoverCatalog(
          'movie',
          { genreId: movieGenre, sortBy: movieSort },
          apiKey
        );
        if (active) setMovieCatalog(items || []);
      } finally {
        if (active) setMovieCatalogLoading(false);
      }
    }
    loadFilteredMovies();
    return () => {
      active = false;
    };
  }, [currentTab, movieGenre, movieSort, apiKey]);

  // Load filtered TV catalog when genre/sort changes
  useEffect(() => {
    if (currentTab !== 'tv' || (tvGenre === 'all' && tvSort === 'popularity.desc')) {
      return;
    }
    let active = true;
    async function loadFilteredTv() {
      setTvCatalogLoading(true);
      try {
        const items = await api.discoverCatalog(
          'tv',
          { genreId: tvGenre, sortBy: tvSort },
          apiKey
        );
        if (active) setTvCatalog(items || []);
      } finally {
        if (active) setTvCatalogLoading(false);
      }
    }
    loadFilteredTv();
    return () => {
      active = false;
    };
  }, [currentTab, tvGenre, tvSort, apiKey]);

  // Load Streaming Provider Hub items when selected
  useEffect(() => {
    if (!selectedProvider) {
      setProviderItems([]);
      return;
    }
    let active = true;
    async function loadProvider() {
      setProviderLoading(true);
      try {
        const items = await api.discoverByProvider(selectedProvider.id, apiKey);
        if (active) setProviderItems(items || []);
      } finally {
        if (active) setProviderLoading(false);
      }
    }
    loadProvider();
    return () => {
      active = false;
    };
  }, [selectedProvider, apiKey]);

  // Handle Search Input with debounce
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);
    const delayDebounce = setTimeout(async () => {
      try {
        const results = await api.searchMedia(trimmed, apiKey);
        setSearchResults(results || []);
      } catch (err) {
        console.error('Search error:', err);
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery, apiKey]);

  // Global keyboard shortcuts (Esc to close overlay, '/' to focus search)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (activePlayer) {
          setActivePlayer(null);
        } else if (selectedMedia) {
          setSelectedMedia(null);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (searchQuery) {
          setSearchQuery('');
        }
        return;
      }

      if (
        e.key === '/' &&
        !activePlayer &&
        !selectedMedia &&
        !settingsOpen &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePlayer, selectedMedia, settingsOpen, searchQuery]);

  // Lock background page scroll while overlay is open
  useEffect(() => {
    const hasOverlay = Boolean(activePlayer || selectedMedia || settingsOpen);
    document.body.style.overflow = hasOverlay ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [activePlayer, selectedMedia, settingsOpen]);

  const handleToggleWatchlist = useCallback((media) => {
    setWatchlist((prev) => {
      const exists = prev.some((item) => isSameMedia(item, media));
      if (exists) {
        return prev.filter((item) => !isSameMedia(item, media));
      }
      return [
        {
          ...media,
          media_type: getMediaType(media),
        },
        ...prev,
      ];
    });
  }, []);

  const handleProgressUpdate = useCallback((media, season = 1, episode = 1) => {
    setHistory((prev) => {
      const mediaType = getMediaType(media);
      const filtered = prev.filter((item) => !isSameMedia(item, media));
      const updated = {
        ...media,
        media_type: mediaType,
        lastSeason: season,
        lastEpisode: episode,
        watchedAt: Date.now(),
      };
      return [updated, ...filtered].slice(0, 15);
    });
  }, []);

  const handleRemoveHistory = useCallback((media) => {
    setHistory((prev) => prev.filter((item) => !isSameMedia(item, media)));
  }, []);

  const handlePlayMedia = useCallback((media, season = 1, episode = 1) => {
    setSelectedMedia(null);
    setActivePlayer({
      media,
      season,
      episode,
    });
  }, []);

  const handleImportSync = useCallback((data) => {
    if (Array.isArray(data?.watchlist)) {
      setWatchlist(data.watchlist);
    }
    if (Array.isArray(data?.history)) {
      setHistory(data.history);
    }
    if (data?.prefs && typeof data.prefs === 'object') {
      writeStorage('artengus_player_prefs', data.prefs);
    }
  }, []);

  const spotlightItems = useMemo(() => {
    const withBackdrop = trending.filter((item) => item.backdrop_path);
    return (withBackdrop.length > 0 ? withBackdrop : trending).slice(0, 5);
  }, [trending]);

  const filteredSearchResults = useMemo(() => {
    if (searchFilter === 'all') return searchResults;
    return searchResults.filter((item) => getMediaType(item) === searchFilter);
  }, [searchResults, searchFilter]);

  const numericSearchId = /^\d+$/.test(searchQuery.trim())
    ? parseInt(searchQuery.trim(), 10)
    : null;

  const isHomeMode = currentTab === 'home' && !searchQuery.trim();
  const isInitialSkeleton = loading && trending.length === 0;
  const showMovieGrid = movieGenre !== 'all' || movieSort !== 'popularity.desc';
  const showTvGrid = tvGenre !== 'all' || tvSort !== 'popularity.desc';

  return (
    <div className="app-container">
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        apiKey={apiKey}
        onSettingsClick={() => setSettingsOpen(true)}
        watchlistCount={watchlist.length}
        searchInputRef={searchInputRef}
      />

      <main className={`main-wrapper ${isHomeMode ? 'home-mode' : 'page-mode'}`}>
        {/* SEARCH MODE */}
        {searchQuery.trim().length > 0 ? (
          <div className="search-container">
            <div className="search-header">
              <h2 className="search-title">
                <Search size={18} style={{ color: 'var(--accent-red)' }} />
                <span>Results for </span>
                <span style={{ color: '#fff' }}>"{searchQuery}"</span>
                {!searchLoading && filteredSearchResults.length > 0 && (
                  <span className="row-count" style={{ marginLeft: '6px' }}>
                    ({filteredSearchResults.length})
                  </span>
                )}
              </h2>

              <div className="filter-pills">
                {SEARCH_FILTERS.map((f) => (
                  <button
                    type="button"
                    key={f.id}
                    onClick={() => setSearchFilter(f.id)}
                    className={`filter-pill ${searchFilter === f.id ? 'active' : ''}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Direct TMDB ID Quick-Stream Banner */}
            {numericSearchId && (
              <div className="tmdb-quick-banner animate-fade-in">
                <div className="tmdb-quick-info">
                  <Sparkles size={18} style={{ color: 'var(--accent-red)' }} />
                  <div>
                    <p className="tmdb-quick-title">
                      Direct Stream TMDB #{numericSearchId} via 1Embed
                    </p>
                    <p className="tmdb-quick-sub">
                      Launch any TMDB title instantly across EXPO, MOB 4K, NEON, AZURE 4K, MUXE, and SPIDER.
                    </p>
                  </div>
                </div>
                <div className="tmdb-quick-actions">
                  <button
                    type="button"
                    onClick={() =>
                      handlePlayMedia({
                        id: numericSearchId,
                        title: `TMDB Movie #${numericSearchId}`,
                        media_type: 'movie',
                      })
                    }
                    className="btn-main-play"
                    style={{ padding: '8px 16px', fontSize: '0.8rem' }}
                  >
                    <Play size={14} fill="#000" color="#000" />
                    <span>Play Movie</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handlePlayMedia(
                        {
                          id: numericSearchId,
                          name: `TMDB Series #${numericSearchId}`,
                          media_type: 'tv',
                        },
                        1,
                        1
                      )
                    }
                    className="btn-main-info"
                    style={{ padding: '8px 16px', fontSize: '0.8rem' }}
                  >
                    <Tv size={14} />
                    <span>Play TV S1:E1</span>
                  </button>
                </div>
              </div>
            )}

            {searchLoading ? (
              <div className="movie-grid" style={{ paddingTop: '16px' }}>
                <div className="movie-card netflix-skeleton" />
                <div className="movie-card netflix-skeleton" />
                <div className="movie-card netflix-skeleton" />
                <div className="movie-card netflix-skeleton" />
              </div>
            ) : filteredSearchResults.length > 0 ? (
              <div className="movie-grid">
                {filteredSearchResults.map((item) => (
                  <MediaCard
                    key={`${getMediaType(item)}-${item.id}`}
                    media={item}
                    onClick={(media) => setSelectedMedia(media)}
                    onPlayClick={(media) => handlePlayMedia(media)}
                    inWatchlist={watchlist.some((w) => isSameMedia(w, item))}
                    onToggleWatchlist={handleToggleWatchlist}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state-card">
                <AlertCircle style={{ color: 'var(--accent-red)' }} size={36} />
                <h3 style={{ color: '#fff', fontSize: '1rem', fontWeight: '800' }}>
                  No matching titles found
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.5' }}>
                  Try a different spelling or enter a numeric TMDB ID (like <code>550</code> or{' '}
                  <code>1396</code>) above to stream directly via 1Embed.
                </p>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* HOME VIEW */}
            {currentTab === 'home' && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {isInitialSkeleton ? (
                  <div className="home-skeleton-wrap">
                    <div className="hero-skeleton netflix-skeleton" />
                    <div className="row-skeleton-group">
                      <div className="row-skeleton-cards">
                        <div className="movie-card netflix-skeleton" />
                        <div className="movie-card netflix-skeleton" />
                        <div className="movie-card netflix-skeleton" />
                        <div className="movie-card netflix-skeleton" />
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {spotlightItems.length > 0 && (
                      <HeroBanner
                        items={spotlightItems}
                        onPlay={(media) => handlePlayMedia(media)}
                        onInfoClick={(media) => setSelectedMedia(media)}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                    )}

                    <div className="rows-wrapper">
                      {/* Streaming Provider Hubs Strip */}
                      <section className="provider-hubs-section">
                        <div className="provider-hubs-track no-scrollbar">
                          {STREAMING_PROVIDERS.map((prov) => {
                            const isActive = selectedProvider?.id === prov.id;
                            return (
                              <button
                                type="button"
                                key={prov.id}
                                onClick={() =>
                                  setSelectedProvider(isActive ? null : prov)
                                }
                                className={`provider-hub-card ${isActive ? 'active' : ''}`}
                                style={{ '--prov-accent': prov.accent }}
                              >
                                <span className="provider-hub-dot" />
                                <div className="provider-hub-text">
                                  <span className="provider-hub-name">{prov.name}</span>
                                  <span className="provider-hub-tag">{prov.tag}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </section>

                      {/* Dynamic Provider Row when a Hub is active */}
                      {selectedProvider && (
                        <section className="provider-results-wrap animate-fade-in">
                          <div className="provider-results-header">
                            <span className="provider-results-badge">
                              Streaming from {selectedProvider.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedProvider(null)}
                              className="provider-clear-btn"
                            >
                              <X size={13} /> Clear filter
                            </button>
                          </div>
                          {providerLoading ? (
                            <div className="row-skeleton-group" style={{ paddingBottom: '16px' }}>
                              <div className="row-skeleton-cards">
                                <div className="movie-card netflix-skeleton" />
                                <div className="movie-card netflix-skeleton" />
                                <div className="movie-card netflix-skeleton" />
                                <div className="movie-card netflix-skeleton" />
                              </div>
                            </div>
                          ) : (
                            <MediaRow
                              title={`Popular on ${selectedProvider.name}`}
                              items={providerItems}
                              onMediaClick={(media) => setSelectedMedia(media)}
                              onPlayClick={handlePlayMedia}
                              watchlist={watchlist}
                              onToggleWatchlist={handleToggleWatchlist}
                            />
                          )}
                        </section>
                      )}

                      {history.length > 0 && (
                        <MediaRow
                          title="Continue Watching"
                          items={history}
                          onMediaClick={(media) => setSelectedMedia(media)}
                          onPlayClick={handlePlayMedia}
                          watchlist={watchlist}
                          onToggleWatchlist={handleToggleWatchlist}
                          isHistoryRow
                          onRemoveHistory={handleRemoveHistory}
                        />
                      )}

                      <TopTenRow
                        title="Top 10 Movies Today"
                        items={trendingMovies}
                        onMediaClick={(media) => setSelectedMedia(media)}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />

                      <MediaRow
                        title="Trending Now"
                        items={trending}
                        onMediaClick={(media) => setSelectedMedia(media)}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />

                      <TopTenRow
                        title="Top 10 Series Today"
                        items={trendingTv}
                        onMediaClick={(media) => setSelectedMedia(media)}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />

                      {animeSeries.length > 0 && (
                        <MediaRow
                          title="Popular Anime"
                          items={animeSeries}
                          onMediaClick={(media) => setSelectedMedia(media)}
                          onPlayClick={handlePlayMedia}
                          watchlist={watchlist}
                          onToggleWatchlist={handleToggleWatchlist}
                        />
                      )}

                      <MediaRow
                        title="Action & Adventure Thrillers"
                        items={actionMovies}
                        onMediaClick={(media) => setSelectedMedia(media)}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                      <MediaRow
                        title="Comedy Hits"
                        items={comedyMovies}
                        onMediaClick={(media) => setSelectedMedia(media)}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                      <MediaRow
                        title="Popular TV Shows"
                        items={popularTv}
                        onMediaClick={(media) => setSelectedMedia(media)}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                      <MediaRow
                        title="Award-Winning Dramas"
                        items={dramaMovies}
                        onMediaClick={(media) => setSelectedMedia(media)}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                      <MediaRow
                        title="Sci-Fi & Fantasy Blockbusters"
                        items={sciFiMovies}
                        onMediaClick={(media) => setSelectedMedia(media)}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* MOVIES TAB */}
            {currentTab === 'movies' && (
              <div className="browse-page">
                <div className="browse-header">
                  <div className="browse-title-group">
                    <Film size={22} style={{ color: 'var(--accent-red)' }} />
                    <div>
                      <h1 className="browse-title">Movies</h1>
                      <p className="browse-subtitle">
                        Browse by genre or sort across 6 failover 4K/HD servers
                      </p>
                    </div>
                  </div>

                  <div className="browse-sort-group">
                    <select
                      value={movieSort}
                      onChange={(e) => setMovieSort(e.target.value)}
                      className="netflix-input"
                      style={{ width: 'auto', padding: '7px 12px', fontSize: '0.78rem' }}
                      aria-label="Sort movies"
                    >
                      <option value="popularity.desc">Most Popular</option>
                      <option value="vote_average.desc">Top Rated</option>
                      <option value="primary_release_date.desc">Newest Releases</option>
                    </select>
                  </div>
                </div>

                <div className="filter-pills" style={{ marginBottom: '22px' }}>
                  {MOVIE_GENRES.map((g) => (
                    <button
                      type="button"
                      key={g.id}
                      onClick={() => setMovieGenre(g.id)}
                      className={`filter-pill ${movieGenre === g.id ? 'active' : ''}`}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>

                {!showMovieGrid ? (
                  <div className="browse-rows">
                    <TopTenRow
                      title="Top 10 Movies Today"
                      items={trendingMovies}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Action & Adventure"
                      items={actionMovies}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Comedies"
                      items={comedyMovies}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Award-Winning Dramas"
                      items={dramaMovies}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Sci-Fi Blockbusters"
                      items={sciFiMovies}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                  </div>
                ) : movieCatalogLoading ? (
                  <div className="movie-grid">
                    <div className="movie-card netflix-skeleton" />
                    <div className="movie-card netflix-skeleton" />
                    <div className="movie-card netflix-skeleton" />
                    <div className="movie-card netflix-skeleton" />
                  </div>
                ) : (
                  <div className="movie-grid">
                    {movieCatalog.map((item) => (
                      <MediaCard
                        key={`movie-${item.id}`}
                        media={item}
                        onClick={(media) => setSelectedMedia(media)}
                        onPlayClick={(media) => handlePlayMedia(media)}
                        inWatchlist={watchlist.some((w) => isSameMedia(w, item))}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TV TAB */}
            {currentTab === 'tv' && (
              <div className="browse-page">
                <div className="browse-header">
                  <div className="browse-title-group">
                    <Tv size={22} style={{ color: 'var(--accent-red)' }} />
                    <div>
                      <h1 className="browse-title">TV Shows</h1>
                      <p className="browse-subtitle">
                        Full season playlists with seamless auto-next episode streaming
                      </p>
                    </div>
                  </div>

                  <div className="browse-sort-group">
                    <select
                      value={tvSort}
                      onChange={(e) => setTvSort(e.target.value)}
                      className="netflix-input"
                      style={{ width: 'auto', padding: '7px 12px', fontSize: '0.78rem' }}
                      aria-label="Sort TV shows"
                    >
                      <option value="popularity.desc">Most Popular</option>
                      <option value="vote_average.desc">Top Rated</option>
                      <option value="first_air_date.desc">Newest Series</option>
                    </select>
                  </div>
                </div>

                <div className="filter-pills" style={{ marginBottom: '22px' }}>
                  {TV_GENRES.map((g) => (
                    <button
                      type="button"
                      key={g.id}
                      onClick={() => setTvGenre(g.id)}
                      className={`filter-pill ${tvGenre === g.id ? 'active' : ''}`}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>

                {!showTvGrid ? (
                  <div className="browse-rows">
                    <TopTenRow
                      title="Top 10 Series Today"
                      items={trendingTv}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Popular TV Shows"
                      items={popularTv}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Top Rated TV Shows"
                      items={topRatedTv}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                  </div>
                ) : tvCatalogLoading ? (
                  <div className="movie-grid">
                    <div className="movie-card netflix-skeleton" />
                    <div className="movie-card netflix-skeleton" />
                    <div className="movie-card netflix-skeleton" />
                    <div className="movie-card netflix-skeleton" />
                  </div>
                ) : (
                  <div className="movie-grid">
                    {tvCatalog.map((item) => (
                      <MediaCard
                        key={`tv-${item.id}`}
                        media={item}
                        onClick={(media) => setSelectedMedia(media)}
                        onPlayClick={(media) => handlePlayMedia(media)}
                        inWatchlist={watchlist.some((w) => isSameMedia(w, item))}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ANIME TAB */}
            {currentTab === 'anime' && (
              <div className="browse-page">
                <div className="browse-header">
                  <div className="browse-title-group">
                    <Sparkles size={22} style={{ color: 'var(--accent-red)' }} />
                    <div>
                      <h1 className="browse-title">Anime</h1>
                      <p className="browse-subtitle">
                        Multi-dub &amp; subbed Japanese animation series and films
                      </p>
                    </div>
                  </div>
                  <div className="filter-pills">
                    {ANIME_FILTERS.map((f) => (
                      <button
                        type="button"
                        key={f.id}
                        onClick={() => setAnimeFilter(f.id)}
                        className={`filter-pill ${animeFilter === f.id ? 'active' : ''}`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {animeFilter === 'all' ? (
                  <div className="browse-rows">
                    <TopTenRow
                      title="Top 10 Anime Today"
                      items={animeSeries}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Highest Rated Anime"
                      items={topAnimeSeries}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Anime Feature Films"
                      items={animeMovies}
                      onMediaClick={(media) => setSelectedMedia(media)}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                  </div>
                ) : (
                  <div className="movie-grid">
                    {(animeFilter === 'series'
                      ? animeSeries
                      : animeFilter === 'top'
                      ? topAnimeSeries
                      : animeMovies
                    ).map((item) => (
                      <MediaCard
                        key={`anime-${getMediaType(item)}-${item.id}`}
                        media={item}
                        onClick={(media) => setSelectedMedia(media)}
                        onPlayClick={(media) => handlePlayMedia(media)}
                        inWatchlist={watchlist.some((w) => isSameMedia(w, item))}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* CLIPS & TRAILERS TAB */}
            {currentTab === 'clips' && (
              <ClipsView
                items={trending}
                apiKey={apiKey}
                onPlayMedia={handlePlayMedia}
                onInfoClick={(media) => setSelectedMedia(media)}
                watchlist={watchlist}
                onToggleWatchlist={handleToggleWatchlist}
              />
            )}

            {/* WATCHLIST TAB */}
            {currentTab === 'watchlist' && (
              <div className="search-container">
                <div className="search-header">
                  <h2 className="watchlist-tab-header">
                    <Heart size={20} style={{ color: 'var(--accent-red)', fill: 'var(--accent-red)' }} />
                    <span>My List</span>
                  </h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {watchlist.length > 0 && (
                      <span className="row-count">{watchlist.length} saved</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(true)}
                      className="filter-pill"
                    >
                      Sync / Backup
                    </button>
                  </div>
                </div>

                {watchlist.length > 0 ? (
                  <div className="movie-grid">
                    {watchlist.map((item) => (
                      <MediaCard
                        key={`${getMediaType(item)}-${item.id}`}
                        media={item}
                        onClick={(media) => setSelectedMedia(media)}
                        onPlayClick={(media) => handlePlayMedia(media)}
                        inWatchlist={true}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="empty-state-card">
                    <Heart style={{ color: '#555562' }} size={36} />
                    <h3 style={{ color: '#fff', fontSize: '1rem', fontWeight: '800' }}>
                      Your List is empty
                    </h3>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.5' }}>
                      Add shows, movies, and anime to your list by clicking the "+" button on cards, details,
                      or spotlight features.
                    </p>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Sleek Cinema Footer */}
      <footer className="cinema-footer">
        <div className="cinema-footer-inner">
          <div className="cinema-footer-brand">
            <span className="cinema-footer-logo">
              ARTEN<span>G</span>US
            </span>
            <p className="cinema-footer-desc">
              Instant 1Embed streaming with zero popups, automatic failover, multi-audio dubs, and subtitles.
            </p>
          </div>
          <div className="cinema-footer-servers">
            <span className="cinema-footer-label">
              <Server size={12} /> Active Stream Nodes:
            </span>
            <div className="cinema-footer-badges">
              {EMBED_SERVERS.map((srv) => (
                <span key={srv.id} className="cinema-footer-node">
                  <span className="cinema-footer-dot" />
                  {srv.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* SETTINGS MODAL */}
      {settingsOpen && (
        <SettingsModal
          currentKey={apiKey}
          onSave={handleSaveApiKey}
          onQuickStream={handlePlayMedia}
          watchlist={watchlist}
          history={history}
          onImportSync={handleImportSync}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* MEDIA DETAILS MODAL */}
      {selectedMedia && (
        <DetailsModal
          media={selectedMedia}
          onClose={() => setSelectedMedia(null)}
          onPlay={handlePlayMedia}
          inWatchlist={watchlist.some((w) => isSameMedia(w, selectedMedia))}
          onToggleWatchlist={handleToggleWatchlist}
          apiKey={apiKey}
        />
      )}

      {/* FULL SCREEN 1EMBED CINEMA PLAYER */}
      {activePlayer && (
        <CinemaPlayer
          media={activePlayer.media}
          initialSeason={activePlayer.season}
          initialEpisode={activePlayer.episode}
          onClose={() => setActivePlayer(null)}
          onProgressUpdate={handleProgressUpdate}
          apiKey={apiKey}
        />
      )}
    </div>
  );
}
