import Studio from './components/Studio';
import {profile,checkRadar,privateMode,load,save,record,localDay} from './services/library';
import {Collections} from './components/Explore';
import AnimeCalendar from './components/AnimeCalendar';
import './cinema.css';
import Discovery from './components/Discovery';
import { useNavigation } from './services/navigation';
import { ANIME_PLAYERS, isAnime } from './services/anime';
import AnimeView from './components/AnimeView';
import './theme.css';
import './premium.css';
import {Appearance} from './Appearance';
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
  catalogNames, fetchCatalogRow, starterCatalog,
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

const EMPTY_ROW = [];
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
  const [studio,showStudio]=useState(false);
  useEffect(()=>{checkRadar()},[]);
  const [theme, setTheme] = useState(() => readStorage('artengus_theme', 'midnight'));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    writeStorage('artengus_theme', theme);
  }, [theme]);
  // Movies & TV catalogs
  const [movieCatalog, setMovieCatalog] = useState([]);
  const [movieCatalogLoading, setMovieCatalogLoading] = useState(false);

  const [tvCatalog, setTvCatalog] = useState([]);
  const [tvCatalogLoading, setTvCatalogLoading] = useState(false);


  // Provider Hub State
  const [providerItems, setProviderItems] = useState([]);
  const [providerLoading, setProviderLoading] = useState(false);

  // Search State
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  // Persistent User State
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem('tmdb_api_key') || DEFAULT_TMDB_API_KEY
  );
  const [watchlist, setWatchlist] = useState(
    () => load('artengus_watchlist',null) ?? (profile==='main'?readStorage('vidking_watchlist',[]):[])
  );
  const [history, setHistory] = useState(
    () => load('artengus_watch_history',null) ?? (profile==='main'?readStorage('vk_watch_history',[]):[])
  );

  const {
    currentTab, setCurrentTab, movieGenre, movieSort, tvGenre, tvSort, animeFilter,
    selectedProvider, setSelectedProvider, searchFilter, searchQuery, setSearchQuery,
    settingsOpen, openSettings, selectedMedia, setSelectedMedia, activePlayer,
    handlePlayMedia, close, update, pending, season, syncEpisode, changeAnime, listType, listSort, clip,
  } = useNavigation(apiKey);

  // On a direct watch link, defer browsing requests until the viewer leaves.
  // Keep an existing catalog mounted so returning preserves the scroll position.
  const [catalogStarted, setCatalogStarted] = useState(() => !activePlayer && !pending);
  const deferCatalog = !catalogStarted && Boolean(activePlayer || pending);
  useEffect(() => {
    if (!deferCatalog) setCatalogStarted(true);
  }, [deferCatalog]);

  const savedItems = useMemo(() => {
    const items = watchlist.filter(item => listType === 'all' || getMediaType(item) === listType);
    if (listSort === 'name') {
      const name = item => item.title || item.name || '';
      items.sort((a, b) => name(a).localeCompare(name(b)));
    }
    if (listSort === 'rating') items.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    return items;
  }, [watchlist, listType, listSort]);

  const [catalog, setCatalog] = useState({});
  const [retry, setRetry] = useState(0);
  const [limited, setLimited] = useState(false);
  const {
    trending = EMPTY_ROW, trendingMovies = [], trendingTv = [], actionMovies = [],
    comedyMovies = [], dramaMovies = [], sciFiMovies = [], popularTv = [],
    topRatedTv = [], animeSeries = [], topAnimeSeries = [], animeMovies = [],
  } = catalog;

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
    save('artengus_watchlist', watchlist);
  }, [watchlist]);

  useEffect(() => {
    save('artengus_watch_history', history);
  }, [history]);

  // Render each row as it arrives. A slow connection gets local titles while
  // the remaining requests and the same-origin backup finish independently.
  useEffect(() => {
    if (deferCatalog) return;
    let active = true;
    const received = new Set();
    const controller = new AbortController();
    let backup;
    let deadline;
    setLoading(true);
    const recover = () => {
      if (!active || received.size === catalogNames.length) return;
      if (!received.size) setCatalog(previous => ({ ...starterCatalog, ...previous }));
      if (apiKey !== DEFAULT_TMDB_API_KEY || backup) return;
      deadline = setTimeout(() => controller.abort(), 9000);
      backup = fetch('/api/catalog', { signal: controller.signal })
        .then(response => response.ok ? response.json() : null)
        .then(data => {
          if (!active || !data) return;
          const missing = {};
          for (const name of catalogNames) {
            if (!received.has(name) && Array.isArray(data[name]) && data[name].length) {
              received.add(name);
              missing[name] = data[name];
            }
          }
          setCatalog(previous => ({ ...previous, ...missing }));
        })
        .catch(() => {}) // Local titles remain available if both routes fail.
        .finally(() => clearTimeout(deadline));
    };
    const timer = setTimeout(recover, 2000);
    const requests = catalogNames.map(async name => {
      try {
        const items = await fetchCatalogRow(name, apiKey);
        if (!active) return;
        received.add(name);
        setCatalog(previous => ({ ...previous, [name]: items }));
      } catch {
        recover();
      }
    });
    Promise.all(requests).then(async () => {
      clearTimeout(timer);
      await backup;
      if (!active) return;
      setLimited(received.size < catalogNames.length);
      setLoading(false);
    });
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(deadline);
      controller.abort();
    };
  }, [apiKey, deferCatalog, retry]);

  // Load filtered Movies catalog when genre/sort changes
  useEffect(() => {
    if (deferCatalog || currentTab !== 'movies' || (movieGenre === 'all' && movieSort === 'popularity.desc')) {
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
  }, [currentTab, movieGenre, movieSort, apiKey, deferCatalog]);

  // Load filtered TV catalog when genre/sort changes
  useEffect(() => {
    if (deferCatalog || currentTab !== 'tv' || (tvGenre === 'all' && tvSort === 'popularity.desc')) {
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
  }, [currentTab, tvGenre, tvSort, apiKey, deferCatalog]);

  // Load Streaming Provider Hub items when selected
  useEffect(() => {
    if (deferCatalog || !selectedProvider) {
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
  }, [selectedProvider, apiKey, deferCatalog]);

  // Handle Search Input with debounce
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (deferCatalog || !trimmed) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    setSearchLoading(true);
    let active = true;
    const delayDebounce = setTimeout(async () => {
      try {
        const results = await api.searchMedia(trimmed, apiKey);
        if (active) setSearchResults(results || []);
      } catch (err) {
        if (!active) return;
        console.error('Search error:', err);
        setSearchResults([]);
      } finally {
        if (active) setSearchLoading(false);
      }
    }, 300);

    return () => { active = false; clearTimeout(delayDebounce); };
  }, [searchQuery, apiKey, deferCatalog]);

  // Global keyboard shortcuts (Esc to close overlay, '/' to focus search)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (document.querySelector('dialog[open]')) return;
        if (activePlayer || selectedMedia || settingsOpen || pending) {
          close();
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
  }, [activePlayer, selectedMedia, settingsOpen, searchQuery, pending, close, setSearchQuery]);

  const playing=Boolean(activePlayer);
  useEffect(()=>{
    if(!playing||privateMode())return;
    const id=setInterval(()=>{
      if(document.hidden)return;
      const day=localDay(new Date()),time=load('minutes');
      save('minutes',{...time,[day]:(time[day]||0)+15});
    },15000);
    return ()=>clearInterval(id);
  },[playing]);
  const hasOverlay = Boolean(studio||activePlayer || selectedMedia || settingsOpen || pending);
  useEffect(() => {
    document.body.style.overflow = hasOverlay ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [hasOverlay]);

  const [notice,notify]=useState(null);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>notify(null),3500);
    return ()=>clearTimeout(timer);
  },[notice]);
  const handleToggleWatchlist = useCallback((media) => {
    notify(media);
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

  const handleProgressUpdate = useCallback((media, season = 1, episode = 1, anime = null) => {
    if(privateMode())return;
    record(media,season,anime?.aniEp||episode);
    setHistory((prev) => {
      const mediaType = getMediaType(media);
      const filtered = prev.filter((item) => !isSameMedia(item, media));
      const updated = {
        ...media,
        media_type: mediaType,
        lastSeason: season,
        lastEpisode: episode,
        lastAnime: anime,
        watchedAt: Date.now(),
      };
      return [updated, ...filtered].slice(0, 15);
    });
  }, []);

  const handleRemoveHistory = useCallback((media) => {
    setHistory((prev) => prev.filter((item) => !isSameMedia(item, media)));
  }, []);

  const handleImportSync = useCallback((data) => {
    if (Array.isArray(data?.watchlist)) {
      setWatchlist(data.watchlist);
    }
    if (Array.isArray(data?.history)) {
      setHistory(data.history);
    }
    if(data?.positions)save('positions',data.positions);
    if (data?.prefs && typeof data.prefs === 'object') {
      writeStorage('artengus_player_prefs', data.prefs);
    }
  }, []);

  const spotlightItems = useMemo(() => {
    const titles = trending.length ? trending : Object.values(catalog).find(row => row.length) || [];
    const withBackdrop = titles.filter((item) => item.backdrop_path);
    return (withBackdrop.length > 0 ? withBackdrop : titles).slice(0, 5);
  }, [catalog, trending]);

  const filteredSearchResults = useMemo(() => {
    if (searchFilter === 'all') return searchResults;
    return searchResults.filter((item) => getMediaType(item) === searchFilter);
  }, [searchResults, searchFilter]);

  const numericSearchId = /^\d+$/.test(searchQuery.trim())
    ? parseInt(searchQuery.trim(), 10)
    : null;

  const isHomeMode = currentTab === 'home' && !searchQuery.trim();
  const isInitialSkeleton = loading && spotlightItems.length === 0;
  const showMovieGrid = movieGenre !== 'all' || movieSort !== 'popularity.desc';
  const showTvGrid = tvGenre !== 'all' || tvSort !== 'popularity.desc';
  const viewedMedia = selectedMedia || activePlayer?.media;
  const animeMode = Boolean(activePlayer?.anime || isAnime(viewedMedia));
  const animePage = currentTab === 'anime' || animeMode;

  return (
    <Appearance theme={theme} media={viewedMedia} blocked={hasOverlay} apiKey={apiKey}>
    <div className="app-container">
      {notice&&<aside className="saved-toast" role="status">
        <span>{watchlist.some(w=>isSameMedia(w,notice))?'Added to My List':'Removed from My List'} · {notice.title||notice.name}</span>
        <button onClick={()=>{handleToggleWatchlist(notice);notify(null)}}>Undo</button>
      </aside>}
      {!deferCatalog && <div inert={hasOverlay} style={{ display: 'contents' }}>

      <Navbar onStudio={()=>showStudio(true)}
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        apiKey={apiKey}
        onSettingsClick={openSettings}
        watchlistCount={watchlist.length}
        searchInputRef={searchInputRef}
      />

      <main key={searchQuery.trim() ? "search" : currentTab} className={`main-wrapper ${isHomeMode ? 'home-mode' : 'page-mode'}`}>
        {limited && !searchQuery.trim() && ['home', 'tv', 'movies', 'anime'].includes(currentTab) && (
          <div className="catalog-notice" role="status">
            {loading ? 'Reconnecting…' : 'Some titles couldn’t load.'}
            <button disabled={loading} onClick={() => setRetry(n => n + 1)}>Retry</button>
            <button aria-label="Dismiss" onClick={() => setLimited(false)}><X size={14} /></button>
          </div>
        )}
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
                    onClick={() => update({ type: f.id })}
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
                      Direct Stream TMDB #{numericSearchId}
                    </p>
                    <p className="tmdb-quick-sub">
                      Use your preferred server or switch during playback.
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
                    onClick={setSelectedMedia}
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
                  <code>1396</code>) above to stream directly.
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
                    <div className="hero-skeleton netflix-skeleton" role="status">Loading titles…</div>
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
                        onInfoClick={setSelectedMedia}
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
                              onMediaClick={setSelectedMedia}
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
                          onMediaClick={setSelectedMedia}
                          onPlayClick={(item, s, e) => handlePlayMedia(item, s, e, item.lastAnime)}
                          watchlist={watchlist}
                          onToggleWatchlist={handleToggleWatchlist}
                          isHistoryRow
                          onRemoveHistory={handleRemoveHistory}
                        />
                      )}

                      <Discovery apiKey={apiKey}
                        catalog={catalog}
                        history={history}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                        onMediaClick={setSelectedMedia}
                        onPlayClick={handlePlayMedia}
                      />

                      <TopTenRow
                        title="Top 10 Movies Today"
                        items={trendingMovies}
                        onMediaClick={setSelectedMedia}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />

                      <MediaRow
                        title="Trending Now"
                        items={trending}
                        onMediaClick={setSelectedMedia}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />

                      <TopTenRow
                        title="Top 10 Series Today"
                        items={trendingTv}
                        onMediaClick={setSelectedMedia}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />

                      {animeSeries.length > 0 && (
                        <MediaRow
                          title="Popular Anime"
                          items={animeSeries}
                          onMediaClick={setSelectedMedia}
                          onPlayClick={handlePlayMedia}
                          watchlist={watchlist}
                          onToggleWatchlist={handleToggleWatchlist}
                        />
                      )}

                      <Collections catalog={catalog} history={history} apiKey={apiKey} onMediaClick={setSelectedMedia} onPlayClick={handlePlayMedia} watchlist={watchlist} onToggleWatchlist={handleToggleWatchlist}/>
                      <MediaRow
                        title="Action & Adventure Thrillers"
                        items={actionMovies}
                        onMediaClick={setSelectedMedia}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                      <MediaRow
                        title="Comedy Hits"
                        items={comedyMovies}
                        onMediaClick={setSelectedMedia}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                      <MediaRow
                        title="Popular TV Shows"
                        items={popularTv}
                        onMediaClick={setSelectedMedia}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                      <MediaRow
                        title="Award-Winning Dramas"
                        items={dramaMovies}
                        onMediaClick={setSelectedMedia}
                        onPlayClick={handlePlayMedia}
                        watchlist={watchlist}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                      <MediaRow
                        title="Sci-Fi & Fantasy Blockbusters"
                        items={sciFiMovies}
                        onMediaClick={setSelectedMedia}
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
                        Browse by genre, rating or release date
                      </p>
                    </div>
                  </div>

                  <div className="browse-sort-group">
                    <select
                      value={movieSort}
                      onChange={(e) => update({ sort: e.target.value })}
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
                      onClick={() => update({ genre: g.id })}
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
                      onMediaClick={setSelectedMedia}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Action & Adventure"
                      items={actionMovies}
                      onMediaClick={setSelectedMedia}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Comedies"
                      items={comedyMovies}
                      onMediaClick={setSelectedMedia}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Award-Winning Dramas"
                      items={dramaMovies}
                      onMediaClick={setSelectedMedia}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Sci-Fi Blockbusters"
                      items={sciFiMovies}
                      onMediaClick={setSelectedMedia}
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
                        onClick={setSelectedMedia}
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
                        Browse seasons and pick an episode to play
                      </p>
                    </div>
                  </div>

                  <div className="browse-sort-group">
                    <select
                      value={tvSort}
                      onChange={(e) => update({ sort: e.target.value })}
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
                      onClick={() => update({ genre: g.id })}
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
                      onMediaClick={setSelectedMedia}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Popular TV Shows"
                      items={popularTv}
                      onMediaClick={setSelectedMedia}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Top Rated TV Shows"
                      items={topRatedTv}
                      onMediaClick={setSelectedMedia}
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
                        onClick={setSelectedMedia}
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
                        Find a series or film and explore its episodes on AniList.
                      </p>
                    </div>
                  </div>
                  <div className="filter-pills">
                    {ANIME_FILTERS.map((f) => (
                      <button
                        type="button"
                        key={f.id}
                        onClick={() => update({ anime: f.id })}
                        className={`filter-pill ${animeFilter === f.id ? 'active' : ''}`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <AnimeCalendar/>
                {animeFilter === 'all' ? (
                  <div className="browse-rows">
                    <TopTenRow
                      title="Top 10 Anime Today"
                      items={animeSeries}
                      onMediaClick={setSelectedMedia}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Highest Rated Anime"
                      items={topAnimeSeries}
                      onMediaClick={setSelectedMedia}
                      onPlayClick={handlePlayMedia}
                      watchlist={watchlist}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                    <MediaRow
                      title="Anime Feature Films"
                      items={animeMovies}
                      onMediaClick={setSelectedMedia}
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
                        onClick={setSelectedMedia}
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
            {currentTab === 'clips' && !selectedMedia && !activePlayer && !settingsOpen && (
              <ClipsView
                clip={clip}
                update={update}
                items={trending}
                apiKey={apiKey}
                onPlayMedia={handlePlayMedia}
                onInfoClick={setSelectedMedia}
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
                      onClick={openSettings}
                      className="filter-pill"
                    >
                      Sync / Backup
                    </button>
                  </div>
                </div>

                {watchlist.length > 0 && (
                  <div className="list-controls">
                    <div className="filter-pills">
                      {SEARCH_FILTERS.map(({ id, label }) => (
                        <button type="button" key={id} aria-pressed={listType === id}
                          className={listType === id ? 'filter-pill active' : 'filter-pill'}
                          onClick={() => update({ list: id })}>
                          {id === 'all' ? 'All titles' : label}
                        </button>
                      ))}
                    </div>
                    <select className="netflix-input" aria-label="Sort My List" value={listSort}
                      onChange={e => update({ order: e.target.value })}>
                      <option value="recent">Recently added</option>
                      <option value="name">Title A–Z</option>
                      <option value="rating">Highest rated</option>
                    </select>
                  </div>
                )}
                {watchlist.length > 0 && !savedItems.length ? (
                  <div className="empty-state-card">
                    <p>No saved titles match this filter.</p>
                    <button className="filter-pill" onClick={() => update({ list: null })}>Show all titles</button>
                  </div>
                ) : watchlist.length > 0 ? (
                  <div className="movie-grid">
                    {savedItems.map((item) => (
                      <MediaCard
                        key={`${getMediaType(item)}-${item.id}`}
                        media={item}
                        onClick={setSelectedMedia}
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
              Switch servers without losing your selected episode.
            </p>
          </div>
          <div className="cinema-footer-servers">
            <span className="cinema-footer-label">
              <Server size={12} /> {animePage ? 'Anime players' : '1Embed servers'}
            </span>
            <div className="cinema-footer-badges">
              {(animePage ? ANIME_PLAYERS : EMBED_SERVERS).map((srv) => (
                <span key={srv.id} className="cinema-footer-node">
                  <span className="cinema-footer-dot" />
                  {srv.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </footer>
      </div>}

      {studio&&<Studio close={()=>showStudio(false)} catalog={catalog} watchlist={watchlist} onToggleWatchlist={handleToggleWatchlist} onOpen={setSelectedMedia} apiKey={apiKey}/>}
      {/* SETTINGS MODAL */}
      {settingsOpen && (
        <SettingsModal
          theme={theme}
          onThemeChange={setTheme}
          animePage={animePage}
          currentKey={apiKey}
          onSave={handleSaveApiKey}
          onQuickStream={handlePlayMedia}
          watchlist={watchlist}
          history={history}
          onImportSync={handleImportSync}
          onClose={close}
        />
      )}

      {pending && <div className="modal-overlay" role="status">
        <button className="filter-pill" onClick={close}>Loading title… Cancel</button>
      </div>}
      {animeMode && (
        <AnimeView
          key={getMediaType(viewedMedia) + viewedMedia.id + Boolean(activePlayer)}
          media={viewedMedia}
          player={activePlayer}
          onClose={close}
          onPlay={handlePlayMedia}
          onProgressUpdate={handleProgressUpdate}
          changeAnime={changeAnime}
          watchlist={watchlist.some(w => isSameMedia(w, viewedMedia))}
          onToggleWatchlist={handleToggleWatchlist}
          apiKey={apiKey}
        />
      )}
      {selectedMedia && !animeMode && (
        <DetailsModal onOpen={setSelectedMedia}
          key={getMediaType(selectedMedia) + selectedMedia.id}
          selectedSeason={season}
          setSelectedSeason={value => update({ season: value }, true)}
          media={selectedMedia}
          onClose={close}
          onPlay={handlePlayMedia}
          inWatchlist={watchlist.some((w) => isSameMedia(w, selectedMedia))}
          onToggleWatchlist={handleToggleWatchlist}
          apiKey={apiKey}
        />
      )}

      {/* FULL SCREEN 1EMBED CINEMA PLAYER */}
      {activePlayer && !animeMode && (
        <CinemaPlayer
          key={getMediaType(activePlayer.media) + activePlayer.media.id}
          syncEpisode={syncEpisode}
          media={activePlayer.media}
          initialSeason={activePlayer.season}
          initialEpisode={activePlayer.episode}
          onClose={close}
          onProgressUpdate={handleProgressUpdate}
          apiKey={apiKey}
        />
      )}
    </div>
    </Appearance>
  );
}
