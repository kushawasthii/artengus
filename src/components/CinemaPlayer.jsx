import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Play,
  ArrowLeft,
  Tv,
  SkipForward,
  SkipBack,
  Server,
  Languages,
  Keyboard,
  RotateCw,
  PanelRightClose,
  PanelRightOpen,
  X,
  Palette,
  ArrowRightLeft,
  Copy,
  Check,
} from 'lucide-react';
import { api } from '../services/api';
import {
  EMBED_SERVERS,
  AUDIO_LANGUAGES,
  PLAYER_COLORS,
  PLAYER_SHORTCUTS,
  buildEmbedUrl,
  buildIframeSnippet,
  getNextServerId,
  normalizeAudioCode,
  normalizeServerId,
  sanitizeHexColor,
} from '../services/embed';
import { readStorage, writeStorage, getMediaType } from '../services/storage';

const DEFAULT_PREFS = {
  server: 's6',
  audio: 'en',
  autoplay: true,
  autonext: true,
  color: '991b1b',
};

export default function CinemaPlayer({
  media,
  initialSeason = 1,
  initialEpisode = 1,
  onClose,
  onProgressUpdate,
  apiKey,
}) {
  const [prefs, setPrefs] = useState(() => {
    const stored =
      readStorage('artengus_player_prefs', null) ?? readStorage('vk_player_prefs', {});
    return {
      ...DEFAULT_PREFS,
      ...stored,
      server: normalizeServerId(stored.server, DEFAULT_PREFS.server),
      audio: normalizeAudioCode(stored.audio, DEFAULT_PREFS.audio),
      color: sanitizeHexColor(stored.color, DEFAULT_PREFS.color),
    };
  });

  const [currentSeason, setCurrentSeason] = useState(initialSeason);
  const [currentEpisode, setCurrentEpisode] = useState(initialEpisode);
  const [seasons, setSeasons] = useState(() =>
    (media.seasons || [])
      .filter((s) => s.season_number > 0)
      .sort((a, b) => a.season_number - b.season_number)
  );
  const [episodes, setEpisodes] = useState([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  const [iframeLoading, setIframeLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [hexDraft, setHexDraft] = useState(`#${prefs.color}`);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const colorMenuRef = useRef(null);
  const shortcutsMenuRef = useRef(null);
  const activeEpisodeRef = useRef(null);
  const jumpToLastEpisodeRef = useRef(false);

  const mediaType = getMediaType(media);
  const isTv = mediaType === 'tv';
  const title = media.title || media.name || 'Untitled';

  // Sync preferences to localStorage
  useEffect(() => {
    writeStorage('artengus_player_prefs', prefs);
  }, [prefs]);

  useEffect(() => {
    setHexDraft(`#${sanitizeHexColor(prefs.color, '991b1b')}`);
  }, [prefs.color]);

  // Close popovers when clicking outside
  useEffect(() => {
    if (!showColorMenu && !showShortcuts) return;

    const handleClickOutside = (e) => {
      if (showColorMenu && colorMenuRef.current && !colorMenuRef.current.contains(e.target)) {
        setShowColorMenu(false);
      }
      if (
        showShortcuts &&
        shortcutsMenuRef.current &&
        !shortcutsMenuRef.current.contains(e.target)
      ) {
        setShowShortcuts(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showColorMenu, showShortcuts]);

  // Reset season/episode if media prop changes
  useEffect(() => {
    setCurrentSeason(initialSeason);
    setCurrentEpisode(initialEpisode);
  }, [media.id, initialSeason, initialEpisode]);

  // Notify parent when watching episode changes
  useEffect(() => {
    if (onProgressUpdate) {
      onProgressUpdate(media, currentSeason, currentEpisode);
    }
  }, [media, currentSeason, currentEpisode, onProgressUpdate]);

  // Load TV show seasons list if not already present on media object
  useEffect(() => {
    if (!isTv) return;
    let active = true;

    async function loadShowSeasons() {
      const existing = (media.seasons || [])
        .filter((s) => s.season_number > 0)
        .sort((a, b) => a.season_number - b.season_number);
      if (existing.length > 0) {
        setSeasons(existing);
        return;
      }
      try {
        const details = await api.getDetails('tv', media.id, apiKey);
        if (active && details?.seasons) {
          const valid = details.seasons
            .filter((s) => s.season_number > 0)
            .sort((a, b) => a.season_number - b.season_number);
          setSeasons(valid.length > 0 ? valid : [{ season_number: 1, name: 'Season 1' }]);
        }
      } catch {
        if (active) setSeasons([{ season_number: 1, name: 'Season 1' }]);
      }
    }

    loadShowSeasons();
    return () => {
      active = false;
    };
  }, [isTv, media.id, media.seasons, apiKey]);

  // Fetch episodes list for sidebar when season changes
  useEffect(() => {
    if (!isTv) return;
    let active = true;

    async function loadEpisodes() {
      setEpisodesLoading(true);
      try {
        const seasonData = await api.getTvSeasonDetails(media.id, currentSeason, apiKey);
        if (active) {
          const loaded = seasonData?.episodes || [];
          setEpisodes(loaded);
          if (jumpToLastEpisodeRef.current && loaded.length > 0) {
            jumpToLastEpisodeRef.current = false;
            setCurrentEpisode(loaded[loaded.length - 1].episode_number);
          }
        }
      } catch (err) {
        console.error('Error loading player sidebar episodes:', err);
        if (active) setEpisodes([]);
      } finally {
        if (active) setEpisodesLoading(false);
      }
    }

    loadEpisodes();
    return () => {
      active = false;
    };
  }, [currentSeason, media.id, isTv, apiKey]);

  // Auto-scroll active episode into view in sidebar
  useEffect(() => {
    if (!isTv || !sidebarOpen || episodesLoading) return;
    activeEpisodeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [isTv, sidebarOpen, episodesLoading, currentEpisode, currentSeason]);

  // Construct 1Embed URL
  const embedUrl = useMemo(
    () =>
      buildEmbedUrl({
        mediaType,
        tmdbId: media.id,
        season: currentSeason,
        episode: currentEpisode,
        server: prefs.server,
        audio: prefs.audio,
        autoplay: prefs.autoplay,
        autonext: prefs.autonext,
        color: prefs.color,
      }),
    [mediaType, media.id, currentSeason, currentEpisode, prefs]
  );

  // Trigger loading shimmer whenever embed URL or manual reload changes
  useEffect(() => {
    setIframeLoading(true);
    const timer = setTimeout(() => setIframeLoading(false), 2400);
    return () => clearTimeout(timer);
  }, [embedUrl, reloadNonce]);

  const updatePref = (key, value) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  };

  const currentSeasonIndex = seasons.findIndex((s) => s.season_number === currentSeason);
  const currentEpIndex = episodes.findIndex((ep) => ep.episode_number === currentEpisode);
  const hasPrevSeason = isTv && currentSeasonIndex > 0;
  const hasNextSeason = isTv && currentSeasonIndex >= 0 && currentSeasonIndex < seasons.length - 1;

  const hasPrevEpisode = isTv && (currentEpIndex > 0 || hasPrevSeason);
  const hasNextEpisode =
    isTv && ((currentEpIndex >= 0 && currentEpIndex < episodes.length - 1) || hasNextSeason);
  const activeEpisodeObj = currentEpIndex >= 0 ? episodes[currentEpIndex] : null;

  const handleNextEpisode = () => {
    if (currentEpIndex >= 0 && currentEpIndex < episodes.length - 1) {
      setCurrentEpisode(episodes[currentEpIndex + 1].episode_number);
    } else if (hasNextSeason) {
      setCurrentSeason(seasons[currentSeasonIndex + 1].season_number);
      setCurrentEpisode(1);
    }
  };

  const handlePrevEpisode = () => {
    if (currentEpIndex > 0) {
      setCurrentEpisode(episodes[currentEpIndex - 1].episode_number);
    } else if (hasPrevSeason) {
      jumpToLastEpisodeRef.current = true;
      setCurrentSeason(seasons[currentSeasonIndex - 1].season_number);
    }
  };

  const handleSeasonSelect = (e) => {
    const nextSeason = parseInt(e.target.value, 10);
    jumpToLastEpisodeRef.current = false;
    setCurrentSeason(nextSeason);
    setCurrentEpisode(1);
  };

  const handleCycleServer = () => {
    updatePref('server', getNextServerId(prefs.server));
  };

  const handleHexInputChange = (e) => {
    const raw = e.target.value;
    setHexDraft(raw);
    const cleaned = raw.replace(/^#/, '').trim();
    if (/^[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(cleaned)) {
      updatePref('color', cleaned.toLowerCase());
    }
  };

  const handleCopyEmbed = async () => {
    try {
      await navigator.clipboard.writeText(buildIframeSnippet(embedUrl));
      setCopiedEmbed(true);
      setTimeout(() => setCopiedEmbed(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const activeServer = EMBED_SERVERS.find((s) => s.id === prefs.server) || EMBED_SERVERS[0];
  const accentColor = `#${sanitizeHexColor(prefs.color, '991b1b')}`;

  return (
    <div
      className="player-overlay animate-fade-in"
      style={{ '--player-accent': accentColor }}
    >
      {/* Player Header Control Bar */}
      <header className="player-header">
        <div className="player-header-left">
          <button type="button" onClick={onClose} className="btn-player-back" title="Back to Browse (Esc)">
            <ArrowLeft size={16} />
            <span className="player-back-text">Back</span>
          </button>

          <div className="player-header-divider" />

          <div className="player-title-info">
            <h1 className="player-title">{title}</h1>
            <p className="player-subtitle">
              <span className="player-live-dot" />
              {isTv
                ? `S${currentSeason} • E${currentEpisode}${activeEpisodeObj?.name ? ` — ${activeEpisodeObj.name}` : ''}`
                : `${activeServer.name} ${activeServer.badge} • 1Embed`}
            </p>
          </div>
        </div>

        {/* 1Embed Stream Controls */}
        <div className="player-header-right">
          {/* Server Selector + Quick Failover Cycle */}
          <div className="player-server-group">
            <div className="player-control-pill" title="Preferred Streaming Server (Auto-failover enabled)">
              <Server size={13} className="player-control-icon" />
              <select
                value={prefs.server}
                onChange={(e) => updatePref('server', e.target.value)}
                className="player-select"
                aria-label="Select streaming server"
              >
                {EMBED_SERVERS.map((srv) => (
                  <option key={srv.id} value={srv.id}>
                    {srv.name} ({srv.badge})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleCycleServer}
              className="btn-player-icon"
              title={`Switch to next server (Current: ${activeServer.name})`}
              aria-label="Switch to next streaming server"
            >
              <ArrowRightLeft size={14} />
            </button>
          </div>

          {/* Audio Track Selector */}
          <div className="player-control-pill" title="Default Audio Language">
            <Languages size={13} className="player-control-icon" />
            <select
              value={prefs.audio}
              onChange={(e) => updatePref('audio', e.target.value)}
              className="player-select"
              aria-label="Select default audio language"
            >
              {AUDIO_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {/* Autoplay & Autonext Toggles */}
          <label className="player-toggle-pill" title="Automatically start playback">
            <input
              type="checkbox"
              checked={prefs.autoplay}
              onChange={() => updatePref('autoplay', !prefs.autoplay)}
              className="player-checkbox"
            />
            <span>Autoplay</span>
          </label>

          {isTv && (
            <label className="player-toggle-pill" title="Automatically play next episode">
              <input
                type="checkbox"
                checked={prefs.autonext}
                onChange={() => updatePref('autonext', !prefs.autonext)}
                className="player-checkbox"
              />
              <span>Auto Next</span>
            </label>
          )}

          {/* Player Progress Bar Accent Color */}
          <div className="player-color-wrapper" ref={colorMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowColorMenu((prev) => !prev);
                setShowShortcuts(false);
              }}
              className={`btn-player-icon ${showColorMenu ? 'active' : ''}`}
              title="Player Progress Bar Color"
              aria-label="Customize player progress bar color"
            >
              <Palette size={15} />
              <span
                className="player-color-swatch-mini"
                style={{ backgroundColor: accentColor }}
              />
            </button>

            {showColorMenu && (
              <div className="player-popover animate-scale-in">
                <div className="player-popover-header">
                  <span>Progress Bar Color</span>
                  <button
                    type="button"
                    onClick={() => setShowColorMenu(false)}
                    className="player-popover-close"
                    aria-label="Close color menu"
                  >
                    <X size={13} />
                  </button>
                </div>
                <div className="player-theme-dots">
                  {PLAYER_COLORS.map((c) => {
                    const isSelected = sanitizeHexColor(prefs.color) === c.hex;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => updatePref('color', c.hex)}
                        className={`theme-dot ${isSelected ? 'active' : ''}`}
                        style={{ backgroundColor: `#${c.hex}` }}
                        title={c.label}
                        aria-label={c.label}
                      />
                    );
                  })}
                </div>
                <div className="player-hex-row">
                  <input
                    type="color"
                    value={accentColor.length === 7 ? accentColor : '#991b1b'}
                    onChange={(e) => updatePref('color', e.target.value.replace('#', ''))}
                    className="player-color-picker"
                    aria-label="Pick custom color"
                  />
                  <input
                    type="text"
                    value={hexDraft}
                    onChange={handleHexInputChange}
                    maxLength={7}
                    placeholder="#991b1b"
                    className="player-hex-input"
                    aria-label="Custom hex color code"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Keyboard Shortcuts */}
          <div className="player-color-wrapper" ref={shortcutsMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowShortcuts((prev) => !prev);
                setShowColorMenu(false);
              }}
              className={`btn-player-icon ${showShortcuts ? 'active' : ''}`}
              title="Player Keyboard Shortcuts"
              aria-label="Show keyboard shortcuts"
            >
              <Keyboard size={15} />
            </button>

            {showShortcuts && (
              <div className="player-popover shortcuts-popover animate-scale-in">
                <div className="player-popover-header">
                  <span>Player Shortcuts</span>
                  <button
                    type="button"
                    onClick={() => setShowShortcuts(false)}
                    className="player-popover-close"
                    aria-label="Close shortcuts menu"
                  >
                    <X size={13} />
                  </button>
                </div>
                <div className="shortcuts-list">
                  {PLAYER_SHORTCUTS.map((item) => (
                    <div key={item.keys} className="shortcut-item">
                      <span className="shortcut-action">{item.action}</span>
                      <kbd className="shortcut-kbd">{item.keys}</kbd>
                    </div>
                  ))}
                  <div className="shortcut-item">
                    <span className="shortcut-action">Exit player</span>
                    <kbd className="shortcut-kbd">Esc</kbd>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Copy Embed Snippet */}
          <button
            type="button"
            onClick={handleCopyEmbed}
            className={`btn-player-icon ${copiedEmbed ? 'active' : ''}`}
            title={copiedEmbed ? 'Copied iframe embed!' : 'Copy 1Embed <iframe> code'}
            aria-label="Copy iframe embed code"
          >
            {copiedEmbed ? <Check size={14} /> : <Copy size={14} />}
          </button>

          {/* Reload Stream */}
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="btn-player-icon"
            title="Reload Stream"
            aria-label="Reload Stream"
          >
            <RotateCw size={15} />
          </button>

          {/* Toggle Episode Sidebar on TV */}
          {isTv && (
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="btn-player-icon"
              title={sidebarOpen ? 'Hide Episodes' : 'Show Episodes'}
              aria-label={sidebarOpen ? 'Hide Episodes' : 'Show Episodes'}
            >
              {sidebarOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
            </button>
          )}
        </div>
      </header>

      {/* Main Body (Iframe + Sidebar) */}
      <div className="player-body">
        <div className="player-iframe-container">
          {iframeLoading && (
            <div className="player-loading-backdrop">
              <div className="spinner" style={{ borderTopColor: accentColor }} />
              <div className="player-loading-meta">
                <span className="player-loading-badge" style={{ borderColor: accentColor }}>
                  {activeServer.name} • {activeServer.badge}
                </span>
                <p className="player-loading-text">
                  Connecting to {activeServer.note.toLowerCase()}...
                </p>
              </div>
            </div>
          )}

          <iframe
            key={`${embedUrl}-${reloadNonce}`}
            src={embedUrl}
            title={`Streaming ${title}`}
            width="100%"
            height="100%"
            frameBorder="0"
            className="player-iframe"
            allowFullScreen
            referrerPolicy="no-referrer"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            onLoad={() => setIframeLoading(false)}
          />

          {/* Quick TV navigation controls below player */}
          {isTv && (
            <div className="player-tv-controls">
              <button
                type="button"
                disabled={!hasPrevEpisode}
                onClick={handlePrevEpisode}
                className="btn-player-nav"
                title="Previous Episode"
                aria-label="Previous Episode"
              >
                <SkipBack size={16} />
              </button>
              <span className="player-nav-label">
                S{currentSeason} &bull; EP {currentEpisode}
              </span>
              <button
                type="button"
                disabled={!hasNextEpisode}
                onClick={handleNextEpisode}
                className="btn-player-nav"
                title="Next Episode"
                aria-label="Next Episode"
              >
                <SkipForward size={16} />
              </button>
            </div>
          )}
        </div>

        {/* TV Series Episode Selection Sidebar */}
        {isTv && sidebarOpen && (
          <aside className="player-sidebar">
            <div className="player-sidebar-header">
              <span className="player-sidebar-title">
                <Tv size={14} style={{ color: accentColor }} />
                Episodes
              </span>

              {seasons.length > 1 ? (
                <select
                  value={currentSeason}
                  onChange={handleSeasonSelect}
                  className="player-season-select"
                  aria-label="Select season"
                >
                  {seasons.map((s) => (
                    <option key={s.season_number} value={s.season_number}>
                      {s.name || `Season ${s.season_number}`}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="player-sidebar-season">Season {currentSeason}</span>
              )}
            </div>

            <div className="player-sidebar-list custom-scrollbar">
              {episodesLoading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px' }}>
                  <div className="netflix-skeleton" style={{ height: '58px', borderRadius: '8px' }} />
                  <div className="netflix-skeleton" style={{ height: '58px', borderRadius: '8px' }} />
                  <div className="netflix-skeleton" style={{ height: '58px', borderRadius: '8px' }} />
                  <div className="netflix-skeleton" style={{ height: '58px', borderRadius: '8px' }} />
                </div>
              ) : episodes.length > 0 ? (
                episodes.map((ep) => {
                  const isActive = ep.episode_number === currentEpisode;
                  return (
                    <button
                      type="button"
                      key={ep.episode_number}
                      ref={isActive ? activeEpisodeRef : null}
                      onClick={() => setCurrentEpisode(ep.episode_number)}
                      className={`player-episode-card ${isActive ? 'active' : ''}`}
                    >
                      <div className="player-ep-icon-box">
                        <Play size={10} fill={isActive ? '#fff' : 'none'} />
                      </div>

                      <div className="player-ep-content">
                        <p className="player-ep-title">
                          {ep.episode_number}. {ep.name}
                        </p>
                        <p className="player-ep-desc">
                          {ep.overview || 'Stream to see what happens in this episode.'}
                        </p>
                      </div>
                    </button>
                  );
                })
              ) : (
                <p style={{ color: '#6b6b7b', fontSize: '0.75rem', padding: '16px', textAlign: 'center' }}>
                  No episode details found for Season {currentSeason}.
                </p>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
