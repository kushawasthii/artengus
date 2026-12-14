export const EMBED_BASE_URL = 'https://1embed.lol';
export const PLAYERS = [
  { id: 'vidzee', name: 'VidZee', base: 'https://player.vidzee.wtf/embed' },
  { id: '1embed', name: '1Embed', base: EMBED_BASE_URL },
];

export function preferredPlayer(prefs) {
  const saved = PLAYERS.find(player => player.id === prefs.provider);
  if (saved) return saved;
  // Preserve legacy audio and autoplay choices that only 1Embed supports.
  return prefs.autoplay === false || (prefs.audio && prefs.audio !== 'en')
    ? PLAYERS.find(player => player.id === '1embed') : PLAYERS[0];
}

function titlePath({ mediaType, tmdbId, season = 1, episode = 1 }) {
  const id = encodeURIComponent(String(tmdbId));
  const number = value => Math.max(1, parseInt(value, 10) || 1);
  return mediaType === 'tv' ? `tv/${id}/${number(season)}/${number(episode)}` : `movie/${id}`;
}

export function vidLinkUrl(title) {
  return 'https://vidlink.pro/' + titlePath(title);
}

// Cross-origin players need scripts and their own origin for media playback.
// Leave popups, parent navigation and external app protocols disabled.
export const PLAYER_SANDBOX = 'allow-scripts allow-same-origin';

export const DEFAULT_SERVER = 's1';
export const EMBED_SERVERS = [
  { id: 's6', name: 'EXPO', badge: 'HD', note: 'HD stream' },
  { id: 's5', name: 'MOB', badge: '4K', note: 'High-bitrate 4K' },
  { id: 's2', name: 'NEON', badge: 'Fast', note: 'Low-latency mirror' },
  { id: 's1', name: 'AZURE', badge: '4K', note: 'Ultra HD stream' },
  { id: 's4', name: 'MUXE', badge: 'HD', note: 'Adaptive multi-audio' },
  { id: 's3', name: 'SPIDER', badge: 'Alt', note: 'Backup mirror' },
];

export const AUDIO_LANGUAGES = [
  { code: 'en', label: 'Original / English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'tl', label: 'Tagalog' },
  { code: 'es', label: 'Spanish' },
  { code: 'esla', label: 'Spanish (LA)' },
  { code: 'fr', label: 'French' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'ptbr', label: 'Portuguese (BR)' },
  { code: 'id', label: 'Indonesian' },
  { code: 'ru', label: 'Russian' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'de', label: 'German' },
  { code: 'it', label: 'Italian' },
  { code: 'th', label: 'Thai' },
  { code: 'tr', label: 'Turkish' },
  { code: 'pl', label: 'Polish' },
  { code: 'cs', label: 'Czech' },
  { code: 'hu', label: 'Hungarian' },
  { code: 'ar', label: 'Arabic' },
  { code: 'zh', label: 'Chinese' },
  { code: 'vi', label: 'Vietnamese' },
  { code: 'nl', label: 'Dutch' },
  { code: 'bn', label: 'Bengali' },
  { code: 'ur', label: 'Urdu' },
  { code: 'ms', label: 'Malay' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'kn', label: 'Kannada' },
  { code: 'mr', label: 'Marathi' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'uk', label: 'Ukrainian' },
];

const AUDIO_ALIAS_MAP = {
  eng: 'en',
  english: 'en',
  original: 'en',
  hin: 'hi',
  hindi: 'hi',
  fil: 'tl',
  tagalog: 'tl',
  tha: 'th',
  thai: 'th',
};

export const PLAYER_COLORS = [
  { hex: '991b1b', label: 'Deep Crimson (Default)' },
  { hex: 'dc2626', label: 'Vibrant Red' },
  { hex: 'e50914', label: 'Cinema Red' },
  { hex: 'f59e0b', label: 'Amber Gold' },
  { hex: '10b981', label: 'Emerald' },
  { hex: '3b82f6', label: 'Electric Blue' },
  { hex: 'a855f7', label: 'Royal Violet' },
  { hex: 'ffffff', label: 'Pure White' },
];

export const PLAYER_SHORTCUTS = [
  { keys: 'Space / K', action: 'Play or pause' },
  { keys: 'M', action: 'Mute or unmute' },
  { keys: '← / J', action: 'Seek backward' },
  { keys: '→ / L', action: 'Seek forward' },
  { keys: '↑ / ↓', action: 'Volume up / down' },
  { keys: 'F', action: 'Toggle fullscreen' },
  { keys: 'C', action: 'Toggle subtitles' },
  { keys: 'I', action: 'Picture-in-Picture' },
  { keys: '< / >', action: 'Playback speed' },
];

const HEX_COLOR_RE = /^[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;
const VALID_SERVER_IDS = new Set(EMBED_SERVERS.map((s) => s.id));
const VALID_AUDIO_CODES = new Set(AUDIO_LANGUAGES.map((l) => l.code));

export function sanitizeHexColor(value, fallback = '991b1b') {
  const cleaned = String(value || '').replace(/^#/, '').trim();
  return HEX_COLOR_RE.test(cleaned) ? cleaned.toLowerCase() : fallback;
}

export function normalizeServerId(server, fallback = DEFAULT_SERVER) {
  const cleaned = String(server || '').trim().toLowerCase();
  return VALID_SERVER_IDS.has(cleaned) ? cleaned : fallback;
}

export function normalizeAudioCode(audio, fallback = 'en') {
  const cleaned = String(audio || '').trim().toLowerCase();
  if (VALID_AUDIO_CODES.has(cleaned)) return cleaned;
  if (AUDIO_ALIAS_MAP[cleaned]) return AUDIO_ALIAS_MAP[cleaned];
  return fallback;
}

export function getNextServerId(currentServerId) {
  const idx = EMBED_SERVERS.findIndex((s) => s.id === currentServerId);
  if (idx === -1) return EMBED_SERVERS[0].id;
  return EMBED_SERVERS[(idx + 1) % EMBED_SERVERS.length].id;
}

export function buildEmbedUrl({
  provider = '1embed',
  mediaType,
  tmdbId,
  season = 1,
  episode = 1,
  server = DEFAULT_SERVER,
  audio = 'en',
  autoplay = false,
  autonext = false,
  color = '991b1b',
}) {
  const isTv = mediaType === 'tv';
  const player = preferredPlayer({ provider });
  const basePath = player.base + '/' + titlePath({ mediaType, tmdbId, season, episode });
  if (player.id === 'vidzee') return basePath;

  const params = new URLSearchParams();

  // Omitting the preference lets the provider pick a different first server.
  params.set('server', normalizeServerId(server));

  const safeAudio = normalizeAudioCode(audio, 'en');
  if (safeAudio !== 'en') {
    params.set('audio', safeAudio);
  }

  if (autoplay) {
    params.set('autoplay', '1');
  }
  if (isTv && autonext) {
    params.set('autonext', '1');
  }

  const safeColor = sanitizeHexColor(color, '991b1b');
  if (safeColor !== '991b1b') {
    params.set('color', safeColor);
  }

  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function buildIframeSnippet(embedUrl) {
  return `<iframe sandbox="${PLAYER_SANDBOX}" src="${embedUrl}" width="100%" height="100%" frameborder="0" allowfullscreen referrerpolicy="no-referrer"></iframe>`;
}
