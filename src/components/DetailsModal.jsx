import React, { useState, useEffect } from 'react';
import { X, Link2, Play, Plus, Check, Star, Server, Film, Languages } from 'lucide-react';
import { api } from '../services/api';
import AnimePicker from './AnimePicker';
import { isAnime } from '../services/anime';
import { EMBED_SERVERS, normalizeServerId, AUDIO_LANGUAGES, normalizeAudioCode, PLAYER_SANDBOX } from '../services/embed';
import { getMediaType, readStorage, writeStorage } from '../services/storage';

export default function DetailsModal({
  media,
  selectedSeason,
  setSelectedSeason,
  onClose,
  onPlay,
  inWatchlist,
  onToggleWatchlist,
  apiKey,
}) {
  const [cast, setCast] = useState([]);
  const [pickAnime, setPickAnime] = useState(false);
  const [seasons, setSeasons] = useState([]);
  const [copyStatus, setCopyStatus] = useState('Copy link');
  useEffect(() => {
    if (copyStatus === 'Copy link') return;
    const timer = setTimeout(() => setCopyStatus('Copy link'), 2000);
    return () => clearTimeout(timer);
  }, [copyStatus]);
  const copyLink = async () => {
    const url = new URL(location.href);
    const season = selectedSeason > 1 ? '?season=' + selectedSeason : '';
    url.hash = '/title/' + getMediaType(media) + '/' + media.id + season;
    try {
      await navigator.clipboard.writeText(url.href);
      setCopyStatus('Copied!');
    } catch {
      window.prompt('Copy this title link', url.href);
    }
  };
  const [episodes, setEpisodes] = useState([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [details, setDetails] = useState(null);
  const [trailer, setTrailer] = useState(null);
  const [showTrailer, setShowTrailer] = useState(false);
  const [backdropError, setBackdropError] = useState(false);
  const [epThumbErrors, setEpThumbErrors] = useState({});
  const [prefs, setPrefs] = useState(() =>
    readStorage('artengus_player_prefs', null) ?? readStorage('vk_player_prefs', {}));

  const title = media.title || media.name || 'Untitled';
  const mediaType = getMediaType(media);
  const isTv = mediaType === 'tv';

  // Fetch full details, cast, and trailer on load
  useEffect(() => {
    let active = true;

    async function loadDetails() {
      try {
        const [fullDetails, castData, videos] = await Promise.all([
          api.getDetails(mediaType, media.id, apiKey),
          api.getCredits(mediaType, media.id, apiKey),
          api.getVideos(mediaType, media.id, apiKey),
        ]);

        if (active) {
          setDetails(fullDetails || media);
          setCast(castData || []);
          setTrailer(videos && videos.length > 0 ? videos[0] : null);

          if (isTv && fullDetails) {
            const regularSeasons = (fullDetails.seasons || [])
              .filter((s) => s.season_number > 0)
              .sort((a, b) => a.season_number - b.season_number);
            const finalSeasons =
              regularSeasons.length > 0
                ? regularSeasons
                : fullDetails.seasons || [{ season_number: 1, name: 'Season 1' }];
            setSeasons(finalSeasons);

          }
        }
      } catch (err) {
        console.error('Error loading modal details:', err);
      }
    }

    loadDetails();
    return () => {
      active = false;
    };
  }, [media, mediaType, isTv, apiKey]);

  // Fetch episodes when selected season changes
  useEffect(() => {
    if (!isTv) return;
    let active = true;

    async function loadEpisodes() {
      setEpisodesLoading(true);
      try {
        const seasonData = await api.getTvSeasonDetails(media.id, selectedSeason, apiKey);
        if (active) {
          setEpisodes(seasonData?.episodes || []);
        }
      } catch (err) {
        console.error('Error loading season episodes:', err);
        if (active) setEpisodes([]);
      } finally {
        if (active) setEpisodesLoading(false);
      }
    }

    loadEpisodes();
    return () => {
      active = false;
    };
  }, [selectedSeason, media.id, isTv, apiKey]);

  const changePrefs = (changes) => {
    const next = { ...prefs, ...changes };
    setPrefs(next);
    writeStorage('artengus_player_prefs', next);
  };

  const rawVote = details?.vote_average ?? media.vote_average ?? 8.5;
  const rating = (rawVote * 10).toFixed(0);
  const voteScore = rawVote.toFixed(1);
  const releaseDate =
    details?.release_date ||
    details?.first_air_date ||
    media.release_date ||
    media.first_air_date;
  const year = releaseDate ? releaseDate.split('-')[0] : 'N/A';

  const formatRuntime = (mins) => {
    if (!mins) return null;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return hrs > 0 ? `${hrs}h ${remMins}m` : `${remMins}m`;
  };

  const runtimeString = formatRuntime(details?.runtime || media.runtime);

  const backdropPath = details?.backdrop_path || media.backdrop_path;
  const backdropUrl =
    backdropPath && !backdropError
      ? `https://image.tmdb.org/t/p/original${backdropPath}`
      : null;

  const genres = (details?.genres || media.genres || [])
    .map(g => typeof g === 'object' ? g.name : g);

  const typeLabel = isTv ? 'TV Series' : 'Movie';

  return (
    <div className="modal-overlay title-page">
      {pickAnime && <AnimePicker media={media} season={selectedSeason} episode={1} episodes={episodes}
        onClose={() => setPickAnime(false)}
        onPick={(selection, episode) => onPlay(media, selectedSeason, episode, selection)} />}
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onClose}
          className="btn-main-circle modal-close-btn"
          aria-label="Back to browsing"
        >
          <X size={18} />
        </button>

        <div className="modal-scroll-area custom-scrollbar">
          {/* Header Banner or Inline Trailer */}
          <div className="modal-banner animate-fade-in">
            {showTrailer && trailer ? (
              <iframe
                sandbox={PLAYER_SANDBOX}
                src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1&rel=0&modestbranding=1`}
                title={`${title} Trailer`}
                className="modal-banner-img"
                style={{ border: 'none', zIndex: 15 }}
                allow="autoplay; encrypted-media; fullscreen"
                allowFullScreen
              />
            ) : backdropUrl ? (
              <img
                src={backdropUrl}
                alt={title}
                className="modal-banner-img"
                onError={() => setBackdropError(true)}
              />
            ) : (
              <div className="modal-banner-fallback" />
            )}

            {!showTrailer && <div className="modal-banner-overlay" />}

            {!showTrailer && (
              <div className="modal-banner-content">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="hero-meta-badge type-tag">ARTENGUS</span>
                  <span className="modal-type-label">{typeLabel}</span>
                </div>

                <h2 className="hero-title modal-banner-title">{title}</h2>

                <div className="hero-button-row">
                  <button
                    type="button"
                    onClick={() => onPlay(media, selectedSeason, 1)}
                    className="btn-main-play"
                  >
                    <Play size={18} fill="#000" color="#000" />
                    <span>Play</span>
                  </button>

                  {(isAnime(media) || isAnime(details)) && (
                    <button type="button" className="btn-main-info" onClick={() => setPickAnime(true)}>
                      Anime players
                    </button>
                  )}
                  {trailer && (
                    <button
                      type="button"
                      onClick={() => setShowTrailer(true)}
                      className="btn-main-info"
                    >
                      <Film size={16} />
                      <span>Trailer</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleWatchlist(media)}
                    className={`btn-main-circle ${inWatchlist ? 'active' : ''}`}
                    title={inWatchlist ? 'Remove from My List' : 'Add to My List'}
                    aria-label={inWatchlist ? 'Remove from My List' : 'Add to My List'}
                  >
                    {inWatchlist ? <Check size={18} /> : <Plus size={18} />}
                  </button>

                  {/* Pre-Playback Multi-Dub Audio Selector */}
                  <div className="modal-audio-pill" title="Preferred Audio / Dub">
                    <Languages size={13} />
                    <select
                      value={normalizeAudioCode(prefs.audio)}
                      onChange={(e) => changePrefs({ audio: e.target.value })}
                      aria-label="Select audio dub before playing"
                    >
                      {AUDIO_LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {showTrailer && (
            <div className="modal-trailer-bar">
              <span>Playing Trailer: {trailer?.name}</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowTrailer(false)}
                  className="filter-pill"
                >
                  Close Trailer
                </button>
                <button
                  type="button"
                  onClick={() => onPlay(media, selectedSeason, 1)}
                  className="filter-pill active"
                >
                  Stream Full Title
                </button>
              </div>
            </div>
          )}

          {/* Details Content */}
          <div className="modal-body">
            <button className="filter-pill copy-title" type="button" onClick={copyLink} aria-live="polite">
              <Link2 size={15} /> {copyStatus}
            </button>
            <div className="modal-grid">
              <div className="modal-left-col">
                <div className="hero-meta-row" style={{ fontSize: '0.82rem' }}>
                  <span className="hero-spotlight-pill">
                    <Star size={11} fill="#fbbf24" color="#fbbf24" />
                    <span>{voteScore}</span>
                  </span>
                  <span className="match-tag">{rating}% Match</span>
                  <span>{year}</span>
                  {runtimeString ? (
                    <span className="modal-runtime">{runtimeString}</span>
                  ) : (
                    seasons.length > 0 && (
                      <span className="modal-runtime">
                        {seasons.length} Season{seasons.length > 1 ? 's' : ''}
                      </span>
                    )
                  )}
                  <span className="hero-meta-badge">4K / HD</span>
                </div>

                <p className="modal-synopsis">
                  {details?.overview || media.overview || 'No synopsis available.'}
                </p>

                {genres.length > 0 && (
                  <div className="modal-chips-row">
                    {genres.map((g) => (
                      <span key={g} className="modal-chip">
                        {g}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="modal-right-col">
                {cast.length > 0 && (
                  <div className="modal-meta-block">
                    <span className="label">Starring</span>
                    <div className="modal-chips-row" style={{ marginTop: '6px' }}>
                      {cast.slice(0, 5).map((actor) => (
                        <span key={actor.name} className="modal-cast-chip">
                          {actor.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="modal-meta-block">
                  <span className="label" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Server size={12} style={{ color: 'var(--accent-red)' }} />
                    Preferred 1Embed server
                  </span>
                  <select className="netflix-input" aria-label="Preferred 1Embed server"
                    value={normalizeServerId(prefs.server)}
                    onChange={event => changePrefs({ server: event.target.value })}>
                    {EMBED_SERVERS.map(server => (
                      <option key={server.id} value={server.id}>{server.name} ({server.badge})</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* TV Episodes Selector Grid */}
            {isTv && (
              <div className="episode-section">
                <div className="episode-section-header">
                  <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#fff' }}>
                    Episodes
                  </h3>

                  {seasons.length > 1 && (
                    <select
                      aria-label="Select season"
                      value={selectedSeason}
                      onChange={(e) => setSelectedSeason(parseInt(e.target.value, 10))}
                      className="netflix-input"
                      style={{ width: 'auto', fontWeight: '700', padding: '8px 14px', cursor: 'pointer' }}
                    >
                      {seasons.map((s) => (
                        <option key={s.season_number} value={s.season_number}>
                          {s.name || `Season ${s.season_number}`}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {episodesLoading ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div className="netflix-skeleton" style={{ height: '74px', borderRadius: '8px' }} />
                    <div className="netflix-skeleton" style={{ height: '74px', borderRadius: '8px' }} />
                  </div>
                ) : (
                  <div className="episode-list">
                    {episodes.map((ep) => {
                      const hasThumb = ep.still_path && !epThumbErrors[ep.episode_number];
                      const epThumbUrl = hasThumb
                        ? `https://image.tmdb.org/t/p/w300${ep.still_path}`
                        : backdropUrl;

                      return (
                        <div
                          key={ep.episode_number}
                          onClick={() => onPlay(media, selectedSeason, ep.episode_number)}
                          className="episode-row"
                        >
                          <span className="episode-number">{ep.episode_number}</span>

                          <div className="episode-thumb-container">
                            {epThumbUrl ? (
                              <img
                                src={epThumbUrl}
                                alt={ep.name}
                                className="episode-thumb-img"
                                onError={() =>
                                  setEpThumbErrors((prev) => ({
                                    ...prev,
                                    [ep.episode_number]: true,
                                  }))
                                }
                              />
                            ) : (
                              <div className="episode-thumb-fallback">
                                <span>EP {ep.episode_number}</span>
                              </div>
                            )}
                            <div className="episode-play-overlay">
                              <div className="episode-play-btn">
                                <Play size={11} fill="#fff" color="#fff" />
                              </div>
                            </div>
                          </div>

                          <div className="episode-details">
                            <div className="episode-details-header">
                              <h4 className="episode-title">{ep.name}</h4>
                              {ep.runtime && (
                                <span className="episode-duration">{ep.runtime}m</span>
                              )}
                            </div>
                            <p className="episode-overview">
                              {ep.overview || 'Stream this episode to follow the storyline.'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    {episodes.length === 0 && (
                      <p style={{ color: '#6b6b7b', fontSize: '0.8rem', padding: '16px 0' }}>
                        No episode details found for this season.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
