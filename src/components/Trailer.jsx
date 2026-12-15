import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { api } from '../services/api';
import { getMediaType } from '../services/storage';
import { useAppearance } from '../useAppearance';

let ready;
function youtube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ready)
    ready = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      script.onerror = () => {
        ready = null;
        reject(new Error('Preview unavailable'));
      };
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.append(script);
    });
  return ready;
}

export default function Trailer({ media, small = false }) {
  const { apiKey } = useAppearance();
  const host = useRef(null),
    player = useRef(null);
  const [playing, show] = useState(false);
  const [muted, mute] = useState(true);
  const type = getMediaType(media);
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(
      async () => {
        const videos = await api.getVideos(type, media.id, apiKey);
        const trailer = videos.find((v) => ['Trailer', 'Teaser'].includes(v.type));
        if (!alive || !trailer) return;
        try {
          const yt = await youtube();
          if (!alive) return;
          const mount = document.createElement('div');
          host.current.append(mount);
          player.current = new yt.Player(mount, {
            videoId: trailer.key,
            playerVars: { controls: 0, playsinline: 1, disablekb: 1, origin: location.origin, rel: 0 },
            events: {
              onReady: ({ target }) => {
                if (!alive) return;
                target.getIframe().tabIndex = -1;
                target.mute();
                target.playVideo();
              },
              onStateChange: ({ data }) => {
                if (alive) show(data === 1 || (data === 3 && player.current?.getCurrentTime?.() > 0));
              },
              onError: () => show(false),
            },
          });
        } catch {
          /* Keep the artwork visible when embeds are blocked. */
        }
      },
      small ? 800 : 3000,
    );
    return () => {
      alive = false;
      clearTimeout(timer);
      player.current?.destroy();
      player.current = null;
    };
  }, [type, media.id, apiKey, small]);
  return (
    <>
      <div ref={host} aria-hidden="true" className={'trailer-layer' + (playing ? ' playing' : '')} />
      {!small && playing && (
        <button
          className="sound-toggle"
          aria-label={muted ? 'Unmute trailer' : 'Mute trailer'}
          onClick={() => {
            if (muted) player.current.unMute();
            else player.current.mute();
            mute(!muted);
          }}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      )}
    </>
  );
}
