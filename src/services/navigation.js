import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, MOVIE_GENRES, TV_GENRES, STREAMING_PROVIDERS } from './api';
import { getMediaType, isSameMedia } from './storage';
import { animeParams, animeSelection, nextAnimeEpisode } from './anime';

const pages = {
  home: 'Home', movies: 'Movies', tv: 'TV Shows', anime: 'Anime',
  clips: 'Clips & Trailers', watchlist: 'My List',
};

function positive(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : 1;
}

function readRoute() {
  const [path, query] = location.hash.slice(1).split('?');
  const params = new URLSearchParams(query);
  const [, page, type, id] = path.split('/');
  const entry = ['title', 'watch'].includes(page) && ['movie', 'tv'].includes(type)
    && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
  const base = entry || page === 'settings' ? params.get('from') : page;
  const tab = Object.hasOwn(pages, base) ? base : 'home';
  return { tab, page: entry || page === 'settings' ? page : tab, params,
    key: entry ? type + '/' + id : null };
}

export function useNavigation(apiKey) {
  const [route, setRoute] = useState(readRoute);
  const { tab, page, params, key } = route;
  const [media, setMedia] = useState(null);
  const [type, id] = key?.split('/') || [];
  const target = useMemo(() => {
    if (!id) return null;
    const item = { id: Number(id), media_type: type };
    const cached = window.history.state?.media;
    const numericTitle = /^TMDB (Movie|Series|Show) #/.test(cached?.title || cached?.name);
    return isSameMedia(cached, item) && !numericTitle ? cached : item;
  }, [type, id]);

  useEffect(() => {
    const restore = () => setRoute(readRoute());
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  useEffect(() => {
    if (!target || target.title || target.name) return;
    let active = true;
    api.getDetails(type, id, apiKey).then(data => {
      if (active) setMedia({ ...data, ...target, title: data?.title || data?.name || 'TMDB #' + id });
    });
    return () => { active = false; };
  }, [target, type, id, apiKey]);

  const item = target?.title || target?.name ? target : isSameMedia(target, media) ? media : null;
  const searchQuery = params.get('q') || '';
  useEffect(() => {
    const label = page === 'settings' ? 'Settings' : item?.title || item?.name ||
      (page === 'watch' ? 'Player' : searchQuery ? 'Search for ' + searchQuery : pages[tab]);
    document.title = label + ' | Artengus';
  }, [page, item, tab, searchQuery]);

  const navigate = useCallback((path, query, replace = false, state = null) => {
    const hash = '#/' + path + (query.size ? '?' + query : '');
    if (hash === location.hash) return;
    window.history[replace ? 'replaceState' : 'pushState'](state, '', hash);
    setRoute(readRoute());
  }, []);

  const update = useCallback((changes, replace = false) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (!value || value === 'all' || value === 'popularity.desc') next.delete(name);
      else next.set(name, value);
    }
    navigate(page + (key ? '/' + key : ''), next, replace, replace ? window.history.state : null);
  }, [navigate, params, page, key]);

  function open(view, data, season = 1, episode = 1, anime) {
    const next = new URLSearchParams(params);
    if (tab !== 'home') next.set('from', tab);
    next.delete('season');
    next.delete('episode');
    for (const [name, value] of Object.entries(animeParams(anime))) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    let path = view;
    if (data) {
      const kind = getMediaType(data);
      path += '/' + kind + '/' + data.id;
      if (view === 'watch' && kind === 'tv') {
        next.set('season', positive(season));
        next.set('episode', positive(episode));
      }
    }
    navigate(path, next, false, { media: data, canGoBack: true });
  }

  function close() {
    if (window.history.state?.canGoBack) return window.history.back();
    const next = new URLSearchParams(params);
    for (const name of ['from', 'season', 'episode', ...Object.keys(animeParams())]) next.delete(name);
    navigate(tab, next, true);
  }

  function choice(name, options, fallback = 'all') {
    const value = params.get(name);
    return options.includes(value) ? value : fallback;
  }

  const season = positive(params.get('season'));
  const episode = positive(params.get('episode'));
  const anime = useMemo(() => animeSelection(params.get('source'), params.get('aniId'),
    params.get('aniEp'), params.get('track')), [params]);
  const changeAnime = useCallback(selection => {
    update({ ...animeParams(selection), episode: type === 'tv' ? selection.aniEp : null }, true);
  }, [type, update]);
  const syncEpisode = useCallback((s, e) => {
    if (page === 'watch' && type === 'tv' && (s !== season || e !== episode)) {
      update({ season: s, episode: e, ...animeParams(nextAnimeEpisode(anime, season, episode, s, e)) }, true);
    }
  }, [page, type, season, episode, update, anime]);

  return {
    currentTab: tab, setCurrentTab: name => navigate(name, new URLSearchParams()),
    movieGenre: choice('genre', MOVIE_GENRES.map(g => g.id)),
    tvGenre: choice('genre', TV_GENRES.map(g => g.id)),
    movieSort: choice('sort', ['vote_average.desc', 'primary_release_date.desc'], 'popularity.desc'),
    tvSort: choice('sort', ['vote_average.desc', 'first_air_date.desc'], 'popularity.desc'),
    animeFilter: choice('anime', ['series', 'movies', 'top']),
    selectedProvider: STREAMING_PROVIDERS.find(p => String(p.id) === params.get('provider')),
    setSelectedProvider: provider => update({ provider: provider?.id }),
    searchQuery, searchFilter: choice('type', ['movie', 'tv']),
    setSearchQuery: q => update({ q, ...(!q && { type: null }) }, Boolean(searchQuery)),
    listType: choice('list', ['movie', 'tv']),
    listSort: choice('order', ['name', 'rating'], 'recent'),
    clip: params.get('clip'), update, close, season,
    pending: Boolean(key && !item && !anime),
    settingsOpen: page === 'settings', openSettings: () => open('settings'),
    selectedMedia: page === 'title' ? item : null,
    setSelectedMedia: data => open('title', data),
    // Identify the catalog type before mounting a player on an unclassified link.
    activePlayer: page === 'watch' && (item || anime) ? { media: item || target, season, episode, anime } : null,
    handlePlayMedia: (data, s, e, selection) => open('watch', data, s, e, selection),
    changeAnime,
    syncEpisode,
  };
}
