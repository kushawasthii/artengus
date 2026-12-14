import React, { useState } from 'react';
import {
  X,
  Key,
  Info,
  ExternalLink,
  Play,
  Server,
  Languages,
  Copy,
  Check,
  Upload,
} from 'lucide-react';
import { DEFAULT_TMDB_API_KEY } from '../services/api';
import { PLAYERS, preferredPlayer, EMBED_SERVERS, AUDIO_LANGUAGES, normalizeAudioCode, normalizeServerId } from '../services/embed';
import { readStorage, writeStorage } from '../services/storage';

function playerPreferences(stored) {
  return {
    provider: preferredPlayer(stored).id,
    server: normalizeServerId(stored.server),
    audio: normalizeAudioCode(stored.audio),
    autoplay: stored.autoplay ?? true,
    autonext: stored.autonext ?? true,
    color: stored.color || '991b1b',
  };
}

export default function SettingsModal({
  currentKey,
  onSave,
  onQuickStream,
  watchlist = [],
  history = [],
  onImportSync,
  onClose,
}) {
  const [keyInput, setKeyInput] = useState(
    currentKey && currentKey !== DEFAULT_TMDB_API_KEY ? currentKey : ''
  );
  const [tmdbIdInput, setTmdbIdInput] = useState('');
  const [quickType, setQuickType] = useState('movie');
  const [quickSeason, setQuickSeason] = useState(1);
  const [quickEpisode, setQuickEpisode] = useState(1);

  const [syncInput, setSyncInput] = useState('');
  const [copiedSync, setCopiedSync] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');

  const [playerPrefs, setPlayerPrefs] = useState(() => {
    const stored =
      readStorage('artengus_player_prefs', null) ?? readStorage('vk_player_prefs', {});
    return playerPreferences(stored);
  });

  const handlePrefChange = (key, value) => {
    const updated = { ...playerPrefs, [key]: value };
    setPlayerPrefs(updated);
    writeStorage('artengus_player_prefs', updated);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(keyInput.trim());
    onClose();
  };

  const handleQuickLaunch = (e) => {
    e.preventDefault();
    const numericId = parseInt(tmdbIdInput.trim(), 10);
    if (!numericId || !onQuickStream) return;
    onQuickStream(
      {
        id: numericId,
        title: quickType === 'movie' ? `TMDB Movie #${numericId}` : `TMDB Show #${numericId}`,
        name: quickType === 'movie' ? `TMDB Movie #${numericId}` : `TMDB Show #${numericId}`,
        media_type: quickType,
      },
      quickType === 'tv' ? Math.max(1, parseInt(quickSeason, 10) || 1) : 1,
      quickType === 'tv' ? Math.max(1, parseInt(quickEpisode, 10) || 1) : 1
    );
  };

  const handleCopySyncCode = async () => {
    const payload = JSON.stringify({
      watchlist,
      history,
      prefs: playerPrefs,
    });
    const encoded = btoa(unescape(encodeURIComponent(payload)));
    try {
      await navigator.clipboard.writeText(encoded);
      setCopiedSync(true);
      setSyncStatus('Sync code copied to clipboard!');
      setTimeout(() => setCopiedSync(false), 2000);
    } catch {
      setSyncInput(encoded);
      setSyncStatus('Copy the sync code from the box below.');
    }
  };

  const handleRestoreSyncCode = () => {
    if (!syncInput.trim() || !onImportSync) return;
    try {
      const decoded = decodeURIComponent(escape(atob(syncInput.trim())));
      const parsed = JSON.parse(decoded);
      onImportSync(parsed);
      if (parsed?.prefs && typeof parsed.prefs === 'object') {
        setPlayerPrefs(playerPreferences(parsed.prefs));
      }
      setSyncInput('');
      setSyncStatus('Watchlist & history synced!');
    } catch {
      setSyncStatus('Invalid sync code. Please paste a valid Artengus sync code.');
    }
  };

  return (
    <div className="modal-overlay animate-fade-in" onClick={onClose}>
      <div
        className="modal-content animate-scale-in"
        style={{ maxWidth: '500px', padding: '26px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="btn-main-circle"
          style={{ position: 'absolute', top: '16px', right: '16px' }}
          aria-label="Close settings"
        >
          <X size={18} />
        </button>

        {/* Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
          <div
            className="btn-main-circle active"
            style={{ width: '40px', height: '40px', border: 'none', cursor: 'default' }}
          >
            <Key size={19} />
          </div>
          <div>
            <h2 className="font-heading" style={{ fontSize: '1.2rem', fontWeight: '800', color: '#fff' }}>
              Artengus Settings &amp; Sync
            </h2>
            <p style={{ fontSize: '0.72rem', color: '#88889a' }}>
              Playback, catalog and backup preferences
            </p>
          </div>
        </div>

        {/* Info Box */}
        <div className="settings-info-box">
          <Info size={18} />
          <div>
            <p style={{ fontWeight: '700', color: '#fff', fontSize: '0.8rem' }}>How it works</p>
            <p style={{ color: '#a5a5b5', fontSize: '0.75rem', marginTop: '3px' }}>
              Switch players during playback. Artengus remembers your choice on this device.
            </p>
          </div>
        </div>

        <div className="settings-input-group">
          <label htmlFor="default-provider">Default player</label>
          <select id="default-provider" className="netflix-input" value={playerPrefs.provider}
            onChange={e => handlePrefChange('provider', e.target.value)}>
            {PLAYERS.map(player => <option key={player.id} value={player.id}>{player.name}</option>)}
          </select>
        </div>
        {playerPrefs.provider === '1embed' && <div className="settings-prefs-grid">
          <div className="settings-input-group" style={{ marginBottom: 0 }}>
            <label htmlFor="default-server-select" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Server size={11} /> Default Server
            </label>
            <select
              id="default-server-select"
              value={playerPrefs.server}
              onChange={(e) => handlePrefChange('server', e.target.value)}
              className="netflix-input"
            >
              {EMBED_SERVERS.map((srv) => (
                <option key={srv.id} value={srv.id}>
                  {srv.name} ({srv.badge})
                </option>
              ))}
            </select>
          </div>

          <div className="settings-input-group" style={{ marginBottom: 0 }}>
            <label htmlFor="default-audio-select" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Languages size={11} /> Default Audio / Dub
            </label>
            <select
              id="default-audio-select"
              value={playerPrefs.audio}
              onChange={(e) => handlePrefChange('audio', e.target.value)}
              className="netflix-input"
            >
              {AUDIO_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>}

        {/* Cross-Device Watchlist & Progress Sync */}
        <div className="settings-divider" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className="settings-input-group" style={{ marginBottom: 0 }}>
            <label htmlFor="sync-code-input">Cross-Device Watchlist &amp; History Sync</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={handleCopySyncCode}
                className="btn-main-info"
                style={{ padding: '8px 12px', fontSize: '0.76rem', flexShrink: 0 }}
              >
                {copiedSync ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedSync ? 'Copied!' : 'Export Code'}</span>
              </button>
              <input
                id="sync-code-input"
                type="text"
                placeholder="Paste sync code from another device..."
                value={syncInput}
                onChange={(e) => setSyncInput(e.target.value)}
                className="netflix-input"
              />
              <button
                type="button"
                onClick={handleRestoreSyncCode}
                disabled={!syncInput.trim()}
                className="btn-main-play"
                style={{ padding: '8px 12px', fontSize: '0.76rem', flexShrink: 0 }}
              >
                <Upload size={13} />
                <span>Import</span>
              </button>
            </div>
            {syncStatus && (
              <p style={{ fontSize: '0.72rem', color: '#4ade80', marginTop: '6px' }}>{syncStatus}</p>
            )}
          </div>
        </div>

        {/* Direct 1Embed TMDB ID Quick Stream */}
        <div className="settings-divider" />
        <form onSubmit={handleQuickLaunch} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="settings-input-group" style={{ marginBottom: 0 }}>
            <label htmlFor="quick-tmdb-id">Quick Stream by TMDB ID</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <select
                value={quickType}
                onChange={(e) => setQuickType(e.target.value)}
                className="netflix-input"
                style={{ width: '105px', flexShrink: 0 }}
                aria-label="Media type"
              >
                <option value="movie">Movie</option>
                <option value="tv">TV Show</option>
              </select>
              <input
                id="quick-tmdb-id"
                type="number"
                min="1"
                placeholder="e.g. 550 or 1396"
                value={tmdbIdInput}
                onChange={(e) => setTmdbIdInput(e.target.value)}
                className="netflix-input"
              />
            </div>
          </div>

          {quickType === 'tv' && (
            <div style={{ display: 'flex', gap: '8px' }}>
              <div className="settings-input-group" style={{ flex: 1, marginBottom: 0 }}>
                <label htmlFor="quick-season">Season</label>
                <input
                  id="quick-season"
                  type="number"
                  min="1"
                  value={quickSeason}
                  onChange={(e) => setQuickSeason(e.target.value)}
                  className="netflix-input"
                />
              </div>
              <div className="settings-input-group" style={{ flex: 1, marginBottom: 0 }}>
                <label htmlFor="quick-episode">Episode</label>
                <input
                  id="quick-episode"
                  type="number"
                  min="1"
                  value={quickEpisode}
                  onChange={(e) => setQuickEpisode(e.target.value)}
                  className="netflix-input"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!tmdbIdInput.trim()}
            className="btn-quick-stream"
          >
            <Play size={14} fill="currentColor" />
            <span>Start playback</span>
          </button>
        </form>

        {/* Optional Custom TMDB API Override */}
        <div className="settings-divider" />
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="settings-input-group" style={{ marginBottom: 0 }}>
            <label htmlFor="tmdb-api-key-input">Custom TMDB API Key Override (Optional)</label>
            <input
              id="tmdb-api-key-input"
              type="password"
              placeholder="Built-in TMDB key active..."
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              className="netflix-input"
            />
          </div>

          <div className="settings-links">
            <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noopener noreferrer">
              Manage TMDB API Key <ExternalLink size={11} />
            </a>
          </div>

          <div className="settings-buttons">
            <button
              type="button"
              onClick={() => {
                setKeyInput('');
                onSave('');
                onClose();
              }}
              className="btn-main-info"
              style={{ flex: 1, padding: '9px' }}
            >
              Reset Default
            </button>
            <button type="submit" className="btn-main-play" style={{ flex: 1, padding: '9px' }}>
              Save Override
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

