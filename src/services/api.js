import { fallbackMovies, fallbackTv } from './fallbackData.js';

export const DEFAULT_TMDB_API_KEY = '2c811e91274d1c89577234422d1f8319';

export const STREAMING_PROVIDERS = [
  { id: 8, name: 'Netflix', accent: '#e50914', tag: 'Original & Trending' },
  { id: 9, name: 'Prime Video', accent: '#00a8e1', tag: 'Blockbusters & Series' },
  { id: 337, name: 'Disney+', accent: '#3b82f6', tag: 'Marvel, Star Wars & Pixar' },
  { id: 1899, name: 'Max', accent: '#7c3aed', tag: 'HBO & Warner Bros.' },
  { id: 350, name: 'Apple TV+', accent: '#e4e4ec', tag: 'Originals in 4K' },
  { id: 283, name: 'Crunchyroll', accent: '#f97316', tag: 'Simulcast Anime' },
];

export const MOVIE_GENRES = [
  { id: 'all', name: 'All Movies' },
  { id: '28', name: 'Action' },
  { id: '12', name: 'Adventure' },
  { id: '16', name: 'Animation' },
  { id: '35', name: 'Comedy' },
  { id: '80', name: 'Crime' },
  { id: '18', name: 'Drama' },
  { id: '14', name: 'Fantasy' },
  { id: '27', name: 'Horror' },
  { id: '9648', name: 'Mystery' },
  { id: '878', name: 'Sci-Fi' },
  { id: '53', name: 'Thriller' },
];

export const TV_GENRES = [
  { id: 'all', name: 'All Series' },
  { id: '10759', name: 'Action & Adventure' },
  { id: '16', name: 'Animation' },
  { id: '35', name: 'Comedy' },
  { id: '80', name: 'Crime' },
  { id: '18', name: 'Drama' },
  { id: '9648', name: 'Mystery' },
  { id: '10765', name: 'Sci-Fi & Fantasy' },
];

const BASE_URL = 'https://api.themoviedb.org/3';
const CACHE_TTL_MS = 5 * 60 * 1000;
const responseCache = new Map();
const inflightRequests = new Map();

export const isKeyValid = (key) => {
  return typeof key === 'string' && key.trim().length > 10;
};

const resolveApiKey = (apiKey) => {
  return isKeyValid(apiKey) ? apiKey.trim() : DEFAULT_TMDB_API_KEY;
};

const fetchFromApi = async (endpoint, apiKey, params = {}) => {
  const cleanKey = apiKey.trim();
  const queryParams = new URLSearchParams({
    api_key: cleanKey,
    language: 'en-US',
    ...params,
  });

  const url = `${BASE_URL}${endpoint}?${queryParams.toString()}`;
  const cached = responseCache.get(url);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  if (inflightRequests.has(url)) {
    return inflightRequests.get(url);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  const requestPromise = (async () => {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`TMDB API error (${response.status}): ${response.statusText}`);
    }
    const data = await response.json();
    responseCache.set(url, { data, timestamp: Date.now() });
    return data;
  })().finally(() => {
    clearTimeout(timeout);
    inflightRequests.delete(url);
  });

  inflightRequests.set(url, requestPromise);
  return requestPromise;
};

const getFallbackCombined = () => [
  ...fallbackMovies.map((m) => ({ ...m, media_type: 'movie' })),
  ...fallbackTv.map((t) => ({ ...t, media_type: 'tv' })),
];

const getFallbackSeason = (numericTvId, numericSeason) => {
  const show = fallbackTv.find((item) => item.id === numericTvId);
  const seasonInfo = show?.seasons?.find((s) => s.season_number === numericSeason);
  const episodeCount = seasonInfo?.episode_count || 10;

  const episodes = [];
  for (let i = 1; i <= episodeCount; i++) {
    episodes.push({
      episode_number: i,
      name: `Episode ${i}`,
      overview: `Stream Episode ${i} of ${show?.name || 'this series'} in HD/4K via 1Embed.`,
      air_date: `2024-01-${String(i).padStart(2, '0')}`,
      still_path: null,
    });
  }
  return { episodes };
};

const genre = id => ['/discover/movie', 'movie', { with_genres: id, sort_by: 'popularity.desc' }];
const anime = (type, rated = false) => ['/discover/' + type, type, {
  with_genres: 16, with_original_language: 'ja',
  sort_by: rated ? 'vote_average.desc' : 'popularity.desc',
  'vote_count.gte': rated ? 150 : 20,
}];

// The browser and the backup endpoint share the same fixed, public catalog.
const rows = {
  trending: ['/trending/all/day'],
  trendingMovies: ['/trending/movie/day', 'movie'],
  trendingTv: ['/trending/tv/day', 'tv'],
  actionMovies: genre(28),
  comedyMovies: genre(35),
  popularTv: ['/tv/popular', 'tv'],
  topRatedTv: ['/tv/top_rated', 'tv'],
  dramaMovies: genre(18),
  sciFiMovies: genre(878),
  animeSeries: anime('tv'),
  topAnimeSeries: anime('tv', true),
  animeMovies: anime('movie'),
};
export const catalogNames = Object.keys(rows);

export async function fetchCatalogRow(name, apiKey) {
  const [endpoint, type, params] = rows[name];
  const data = await fetchFromApi(endpoint, resolveApiKey(apiKey), params);
  const items = type
    ? data.results.map(item => ({ ...item, media_type: type, animeCatalog: params?.with_original_language === 'ja' }))
    : data.results.filter(item => item.media_type === 'movie' || item.media_type === 'tv');
  if (!items.length) throw new Error('Empty catalog row');
  return items;
}

export const starterCatalog = {
  trending: getFallbackCombined(), trendingMovies: fallbackMovies, trendingTv: fallbackTv,
};

export const api = {
  async explore(endpoint, params, key) {
    return fetchFromApi('/'+endpoint,resolveApiKey(key),params);
  },
  async artwork(type,id,key) {
    try {
      const data=await fetchFromApi('/'+type+'/'+id+'/images',resolveApiKey(key),{'include_image_language':'en,null'});
      return data.logos?.find(logo=>logo.iso_639_1==='en')?.file_path;
    } catch { return null; }
  },
  discoverCatalog: async (
    mediaType = 'movie',
    { genreId = 'all', sortBy = 'popularity.desc', year = '', providerId = null, page = 1 } = {},
    apiKey
  ) => {
    const key = resolveApiKey(apiKey);
    const params = {
      sort_by: sortBy,
      page,
      'vote_count.gte': sortBy === 'vote_average.desc' ? 200 : 10,
    };
    if (genreId && genreId !== 'all') {
      params.with_genres = genreId;
    }
    if (year) {
      if (mediaType === 'movie') params.primary_release_year = year;
      else params.first_air_date_year = year;
    }
    if (providerId) {
      params.with_watch_providers = providerId;
      params.watch_region = 'US';
    }
    try {
      const data = await fetchFromApi(`/discover/${mediaType}`, key, params);
      return (data.results || []).map((item) => ({ ...item, media_type: mediaType }));
    } catch (error) {
      console.error(`Error discovering ${mediaType} catalog:`, error);
      return mediaType === 'movie' ? fallbackMovies : fallbackTv;
    }
  },

  discoverByProvider: async (providerId, apiKey) => {
    const key = resolveApiKey(apiKey);
    try {
      const [movies, tv] = await Promise.all([
        fetchFromApi('/discover/movie', key, {
          with_watch_providers: providerId,
          watch_region: 'US',
          sort_by: 'popularity.desc',
        }),
        fetchFromApi('/discover/tv', key, {
          with_watch_providers: providerId,
          watch_region: 'US',
          sort_by: 'popularity.desc',
        }),
      ]);
      const combined = [
        ...(movies.results || []).slice(0, 10).map((m) => ({ ...m, media_type: 'movie' })),
        ...(tv.results || []).slice(0, 10).map((t) => ({ ...t, media_type: 'tv' })),
      ].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
      return combined;
    } catch (error) {
      console.error(`Error fetching provider ${providerId}:`, error);
      return getFallbackCombined();
    }
  },

  searchMedia: async (query, apiKey) => {
    if (!query || query.trim() === '') return [];

    const key = resolveApiKey(apiKey);
    try {
      const data = await fetchFromApi('/search/multi', key, { query: query.trim() });
      return (data.results || []).filter(
        (item) => item.media_type === 'movie' || item.media_type === 'tv'
      );
    } catch (error) {
      console.error('Error searching media from TMDB:', error);
      const cleanQuery = query.toLowerCase().trim();
      return getFallbackCombined().filter((item) => {
        const title = (item.title || item.name || '').toLowerCase();
        const overview = (item.overview || '').toLowerCase();
        return title.includes(cleanQuery) || overview.includes(cleanQuery);
      });
    }
  },

  getDetails: async (mediaType, id, apiKey) => {
    const numericId = parseInt(id, 10);
    const catalog = mediaType === 'movie' ? fallbackMovies : fallbackTv;
    const fallbackFound = catalog.find((item) => item.id === numericId);
    const key = resolveApiKey(apiKey);

    try {
      const details = await fetchFromApi(`/${mediaType}/${numericId}`, key);
      return { ...details, media_type: mediaType };
    } catch (error) {
      console.error(`Error fetching ${mediaType} details from TMDB:`, error);
      return fallbackFound || null;
    }
  },

  getCredits: async (mediaType, id, apiKey) => {
    const numericId = parseInt(id, 10);
    const catalog = mediaType === 'movie' ? fallbackMovies : fallbackTv;
    const fallbackFound = catalog.find((item) => item.id === numericId);
    const key = resolveApiKey(apiKey);

    try {
      const data = await fetchFromApi(`/${mediaType}/${numericId}/credits`, key);
      return (data.cast || []).slice(0, 10);
    } catch (error) {
      console.error(`Error fetching ${mediaType} credits from TMDB:`, error);
      return fallbackFound?.cast || [];
    }
  },

  getVideos: async (mediaType, id, apiKey) => {
    const numericId = parseInt(id, 10);
    const key = resolveApiKey(apiKey);
    try {
      const data = await fetchFromApi(`/${mediaType}/${numericId}/videos`, key);
      const videos = (data.results || []).filter((v) => v.site === 'YouTube' && v.key);
      // Prioritize official Trailers, then Teasers, then Clips
      return videos.sort((a, b) => {
        const rank = (t) => (t === 'Trailer' ? 0 : t === 'Teaser' ? 1 : t === 'Clip' ? 2 : 3);
        return rank(a.type) - rank(b.type);
      });
    } catch (error) {
      console.error(`Error fetching ${mediaType} videos:`, error);
      return [];
    }
  },

  getClipsFeed: async (items = [], apiKey) => {
    const targets = items.slice(0, 12);
    const results = await Promise.all(
      targets.map(async (media) => {
        const type = media.media_type === 'tv' || media.first_air_date ? 'tv' : 'movie';
        const videos = await api.getVideos(type, media.id, apiKey);
        if (!videos.length) return null;
        return {
          media: { ...media, media_type: type },
          video: videos[0],
        };
      })
    );
    return results.filter(Boolean);
  },

  getTvSeasonDetails: async (tvId, seasonNumber, apiKey) => {
    const numericTvId = parseInt(tvId, 10);
    const numericSeason = parseInt(seasonNumber, 10);
    const key = resolveApiKey(apiKey);

    try {
      return await fetchFromApi(`/tv/${numericTvId}/season/${numericSeason}`, key);
    } catch (error) {
      console.error(`Error fetching TV season ${seasonNumber} details from TMDB:`, error);
      return getFallbackSeason(numericTvId, numericSeason);
    }
  },
};
