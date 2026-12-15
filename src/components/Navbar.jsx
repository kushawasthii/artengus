import React, { useState, useEffect } from 'react';
import {
  Search,
  Heart,
  UserRound, Settings,
  Wifi,
  WifiOff,
  X,
  Home,
  Tv,
  Film,
  Sparkles,
  Clapperboard,
} from 'lucide-react';

export default function Navbar({
  currentTab,
  setCurrentTab,
  searchQuery,
  setSearchQuery,
  apiKey,
  onStudio,onSettingsClick,
  watchlistCount = 0,
  searchInputRef,
}) {
  const [scrolled, setScrolled] = useState(false);
  const isApiActive = typeof apiKey === 'string' && apiKey.trim().length > 10;

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleNavClick = (tab) => {
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className={`navbar ${scrolled ? 'scrolled' : ''}`}>
        {/* Logo & Navigation Links */}
        <div className="navbar-brand">
          <div
            className="navbar-logo"
            onClick={() => handleNavClick('home')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && handleNavClick('home')}
          >
            <span className="navbar-logo-mark" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5.14v14l11-7-11-7z" />
              </svg>
            </span>
            <span>
              ARTEN<span className="navbar-logo-dot">G</span>US
            </span>
          </div>

          <nav className="navbar-nav" aria-label="Primary Navigation">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className={`navbar-link ${currentTab === 'home' && !searchQuery ? 'active' : ''}`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('movies')}
              className={`navbar-link ${currentTab === 'movies' && !searchQuery ? 'active' : ''}`}
            >
              Movies
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('tv')}
              className={`navbar-link ${currentTab === 'tv' && !searchQuery ? 'active' : ''}`}
            >
              TV Shows
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('anime')}
              className={`navbar-link ${currentTab === 'anime' && !searchQuery ? 'active' : ''}`}
            >
              Anime
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('clips')}
              className={`navbar-link ${currentTab === 'clips' && !searchQuery ? 'active' : ''}`}
            >
              Clips
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('watchlist')}
              className={`navbar-link ${currentTab === 'watchlist' && !searchQuery ? 'active' : ''}`}
            >
              My List{watchlistCount > 0 ? ` (${watchlistCount})` : ''}
            </button>
          </nav>
        </div>

        {/* Search Input, Badges & Actions */}
        <div className="navbar-actions">
          <div className="navbar-search">
            <Search size={15} className="navbar-search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search titles"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search movies, shows, or TMDB ID"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="navbar-search-clear"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            ) : (
              <kbd className="navbar-search-kbd" aria-hidden="true">/</kbd>
            )}
          </div>

          {/* API Status Badge */}
          <button
            type="button"
            onClick={onSettingsClick}
            className={`status-badge ${isApiActive ? 'live' : 'offline'}`}
            title={isApiActive ? 'TMDB Live API Connected' : 'Offline Catalog'}
          >
            {isApiActive ? (
              <>
                <Wifi size={10} />
                <span>Live</span>
              </>
            ) : (
              <>
                <WifiOff size={10} />
                <span>Catalog</span>
              </>
            )}
          </button>

          <button className="navbar-icon-btn" onClick={onStudio} aria-label="My cinema" title="My cinema"><UserRound size={17}/></button>
          <button
            type="button"
            onClick={onSettingsClick}
            className="navbar-icon-btn"
            title="Settings, Sync & Quick Stream"
            aria-label="Settings, Sync & Quick Stream"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* Mobile Bottom Tab Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className={`mobile-nav-item ${currentTab === 'home' && !searchQuery ? 'active' : ''}`}
        >
          <Home size={17} />
          <span>Home</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('movies')}
          className={`mobile-nav-item ${currentTab === 'movies' && !searchQuery ? 'active' : ''}`}
        >
          <Film size={17} />
          <span>Movies</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('tv')}
          className={`mobile-nav-item ${currentTab === 'tv' && !searchQuery ? 'active' : ''}`}
        >
          <Tv size={17} />
          <span>Series</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('anime')}
          className={`mobile-nav-item ${currentTab === 'anime' && !searchQuery ? 'active' : ''}`}
        >
          <Sparkles size={17} />
          <span>Anime</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('clips')}
          className={`mobile-nav-item ${currentTab === 'clips' && !searchQuery ? 'active' : ''}`}
        >
          <Clapperboard size={17} />
          <span>Clips</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('watchlist')}
          className={`mobile-nav-item ${currentTab === 'watchlist' && !searchQuery ? 'active' : ''}`}
        >
          <Heart size={17} />
          <span>List</span>
        </button>
      </nav>
    </>
  );
}
