import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { load, save, privateMode } from '../services/library';
const Party = lazy(() => import('./Cloud'));
function objectURL(file, set) {
  if (!file) {
    set('');
    return;
  }
  const blob = URL.createObjectURL(file);
  set(blob);
  return () => URL.revokeObjectURL(blob);
}
export default function NativePlayer({ files, positionKey, autonext, onAdvance }) {
  const video = useRef(),
    thumb = useRef(),
    tap = useRef(0);
  const [index, select] = useState(0),
    [src, set] = useState(''),
    [subtitle, caption] = useState(),
    [track, sub] = useState(''),
    [size, font] = useState(100),
    [ink, color] = useState('#ffffff'),
    [time, seek] = useState(0),
    [duration, length] = useState(0),
    [count, down] = useState(null),
    [peek, preview] = useState(null),
    [room, join] = useState(false),
    [error, say] = useState('');
  const file = files[index];
  const key = positionKey + '/' + file.size;
  useEffect(() => objectURL(file, set), [file]);
  useEffect(() => objectURL(subtitle, sub), [subtitle]);
  useEffect(() => {
    const player = video.current;
    function store() {
      if (privateMode() || !Number.isFinite(player.duration)) return;
      save('positions', { ...load('positions'), [key]: player.ended ? 0 : player.currentTime });
    }
    const id = setInterval(store, 5000);
    window.addEventListener('pagehide', store);
    player.addEventListener('pause', store);
    return () => {
      store();
      clearInterval(id);
      window.removeEventListener('pagehide', store);
      player.removeEventListener('pause', store);
    };
  }, [key]);
  useEffect(() => {
    if (count === null) return;
    const timer = setTimeout(
      () => {
        if (count > 0) {
          down(count - 1);
          return;
        }
        down(null);
        select((i) => i + 1);
        caption(null);
        onAdvance();
      },
      count ? 1000 : 0,
    );
    return () => clearTimeout(timer);
  }, [count, onAdvance]);
  function jump(t) {
    if (duration) video.current.currentTime = Math.max(0, Math.min(duration, t));
  }
  function hotkey(e) {
    if (e.target !== e.currentTarget) return;
    const player = video.current;
    if (e.key === 'ArrowRight') jump(time + 10);
    else if (e.key === 'ArrowLeft') jump(time - 10);
    else if (e.key === ' ' || e.key === 'k') {
      if (player.paused) player.play().catch(() => {});
      else player.pause();
    } else if (e.key === 'm') player.muted = !player.muted;
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  return (
    <div
      className="native"
      tabIndex={0}
      onKeyDown={hotkey}
      style={{ '--caption': ink, '--caption-size': size + '%' }}
    >
      <video
        ref={video}
        controls
        playsInline
        autoPlay
        src={src || undefined}
        onError={() => say('This file could not be played in this browser.')}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          length(Number.isFinite(v.duration) ? v.duration : 0);
          const t = privateMode() ? 0 : load('positions')[key];
          if (t > 0 && t < v.duration - 2) v.currentTime = t;
          say('');
        }}
        onDurationChange={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) length(e.currentTarget.duration);
        }}
        onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
        onTouchEnd={(e) => {
          if (Date.now() - tap.current < 300) {
            const rect = e.currentTarget.getBoundingClientRect();
            jump(time + (e.changedTouches[0].clientX - rect.left > rect.width / 2 ? 10 : -10));
          }
          tap.current = Date.now();
        }}
        onPlay={() => down(null)}
        onEnded={() => {
          if (index + 1 < files.length && autonext) down(8);
        }}
      >
        {track && <track key={track} kind="subtitles" srcLang="en" src={track} default />}
      </video>
      <div className="seek">
        <video
          muted
          preload="metadata"
          ref={thumb}
          src={src || undefined}
          style={{
            display: peek === null ? 'none' : 'block',
            left: 'clamp(0px,' + peek + '%,calc(100% - 140px))',
          }}
        />
        <input
          aria-label="Seek"
          type="range"
          value={time}
          max={duration || 1}
          step=".1"
          onChange={(e) => jump(+e.target.value)}
          onMouseLeave={() => preview(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            preview(x * 100);
            if (duration) thumb.current.currentTime = x * duration;
          }}
        />
      </div>
      <div className="tools">
        {count !== null && <button onClick={() => down(null)}>Next file in {count}s · Cancel</button>}
        {index + 1 < files.length && <button onClick={() => down(0)}>Skip outro · next file</button>}
        <button onClick={() => jump(time + 90)}>Skip intro +90s</button>
        <select
          aria-label="Playback speed"
          defaultValue="1"
          onChange={(e) => (video.current.playbackRate = +e.target.value)}
        >
          {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((v) => (
            <option value={v} key={v}>
              {v}×
            </option>
          ))}
        </select>
        {document.pictureInPictureEnabled && (
          <button
            onClick={() =>
              video.current.requestPictureInPicture().catch(() => say('Picture-in-picture unavailable.'))
            }
          >
            Picture in picture
          </button>
        )}
        {globalThis.RemotePlayback && (
          <button
            onClick={() => video.current.remote.prompt().catch(() => say('No cast device selected.'))}
          >
            Cast
          </button>
        )}
        <label>
          Subtitles
          <input type="file" accept=".vtt" onChange={(e) => caption(e.target.files[0])} />
        </label>
        <input
          type="color"
          aria-label="Subtitle color"
          value={ink}
          onChange={(e) => color(e.target.value)}
        />
        <input
          type="range"
          aria-label="Subtitle size"
          min="70"
          max="200"
          value={size}
          onChange={(e) => font(e.target.value)}
        />
        <button onClick={() => join(!room)}>Watch party</button>
      </div>
      <small>
        {error || 'Focus player for K play/pause, M mute and ← → seek. Local files stay on your device.'}
      </small>
      {room && (
        <Suspense fallback="Loading…">
          <Party video={video} positionKey={positionKey} />
        </Suspense>
      )}
    </div>
  );
}
