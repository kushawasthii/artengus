export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function getMediaType(media) {
  if (!media) return 'movie';
  if (media.media_type === 'tv' || media.media_type === 'movie') {
    return media.media_type;
  }
  return media.first_air_date || media.seasons || (!media.title && media.name) ? 'tv' : 'movie';
}

export function isSameMedia(a, b) {
  if (!a || !b) return false;
  return Number(a.id) === Number(b.id) && getMediaType(a) === getMediaType(b);
}
