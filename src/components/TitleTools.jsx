import { useState } from 'react';
import { api } from '../services/api';
import { load, save, linkFor, nameOf, share, model } from '../services/library';
import { titleKey } from '../services/discovery';
import { getMediaType } from '../services/storage';

export function Recap({ episodes, current }) {
  const [text, set] = useState('');
  const earlier = episodes.filter((e) => e.episode_number < current && e.overview).slice(-3);
  if (!earlier.length) return null;
  return (
    <details className="recap">
      <summary>Previously · through episode {current - 1}</summary>
      {earlier.map((ep) => (
        <p key={ep.episode_number}>
          E{ep.episode_number} · {ep.overview}
        </p>
      ))}
      <button
        onClick={async () => {
          set('Summarizing…');
          set(
            (await model(
              'Summarize only these previous episode descriptions in three sentences. Do not add outside facts or predict later events. ' +
                earlier.map((x) => x.overview).join('\n'),
            ).catch(() => '')) ||
              'On-device AI unavailable. Previous episode descriptions are shown above.',
          );
        }}
      >
        Summarize on device
      </button>
      <p>{text}</p>
    </details>
  );
}
export default function TitleTools({ media, details, apiKey, cast, onOpen }) {
  const key = titleKey(media),
    name = nameOf(media),
    type = getMediaType(media);
  const [review, edit] = useState(() => load('reviews')[key] || { rating: 0, text: '' });
  const [status, message] = useState(''),
    [list, show] = useState([]),
    [finished, finish] = useState(() => !!load('finished')[key]);
  const [alert, remind] = useState(() => !!load('radar')[key]);
  async function browse(path, field, label, kind = type) {
    message('Loading…');
    show([]);
    try {
      let data = await api.explore(path, {}, apiKey);
      const sorted = (data[field] || []).filter(
        (x) => x.id !== media.id || (x.media_type && x.media_type !== type),
      );
      if (field !== 'results')
        sorted.sort((a, b) =>
          (a.release_date || a.first_air_date || '9999').localeCompare(
            b.release_date || b.first_air_date || '9999',
          ),
        );
      show(sorted.map((x) => ({ ...x, media_type: x.media_type || kind })));
      message(sorted.length ? label : 'No matches available.');
    } catch {
      message('Could not load these titles.');
    }
  }
  async function card() {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const c = canvas.getContext('2d');
    c.fillStyle = '#10101c';
    c.fillRect(0, 0, 1080, 1350);
    if (media.poster_path)
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = 'https://image.tmdb.org/t/p/w780' + media.poster_path;
        await img.decode();
        c.drawImage(img, 200, 32, 680, 1020);
      } catch {
        /* Text card */
      }
    c.fillStyle = 'white';
    c.font = 'bold 62px sans-serif';
    c.textAlign = 'center';
    c.fillText(name, 540, 1160, 990);
    c.fillStyle = '#c4afff';
    c.font = '38px sans-serif';
    c.fillText(
      'ARTENGUS  •  ' + (review.rating ? review.rating + '/5 stars' : 'My movie pick'),
      540,
      1260,
    );
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'artengus.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    });
  }
  return (
    <details className="title-tools">
      <summary>Movie match · reviews · sharing</summary>
      <div className="tools">
        <button
          onClick={() => browse(type + '/' + media.id + '/recommendations', 'results', 'Similar titles')}
        >
          Movie match
        </button>
        {details?.belongs_to_collection && (
          <button
            onClick={() =>
              browse(
                'collection/' + details.belongs_to_collection.id,
                'parts',
                'Collection · release order',
              )
            }
          >
            Collection timeline
          </button>
        )}
        <a
          target="_blank"
          rel="noreferrer"
          href={'https://music.youtube.com/search?q=' + encodeURIComponent(name + ' soundtrack')}
        >
          Soundtrack ↗
        </a>
        <button onClick={() => share(name, linkFor(media))}>Share</button>
        <button onClick={card}>Download story card</button>
        <a
          target="_blank"
          rel="noreferrer"
          href={'https://wa.me/?text=' + encodeURIComponent(name + ' ' + linkFor(media))}
        >
          WhatsApp ↗
        </a>
        <button
          aria-pressed={finished}
          onClick={() => {
            save('finished', { ...load('finished'), [key]: !finished });
            finish(!finished);
          }}
        >
          {finished ? 'Completed ✓' : 'Mark complete'}
        </button>
        <button
          aria-pressed={alert}
          onClick={() => {
            const data = load('radar');
            if (alert) delete data[key];
            else
              data[key] = {
                name,
                date:
                  details?.release_date ||
                  details?.first_air_date ||
                  media.release_date ||
                  media.first_air_date,
                url: linkFor(media),
              };
            save('radar', data);
            remind(!alert);
          }}
        >
          {alert ? 'On release radar ✓' : 'Add to release radar'}
        </button>
      </div>
      <div className="tools">
        <select
          aria-label="Actor filmography"
          defaultValue=""
          onChange={(e) =>
            browse(
              'person/' + e.target.value + '/combined_credits',
              'cast',
              'Acting credits · release order',
              'movie',
            )
          }
        >
          <option value="" disabled>
            Explore an actor
          </option>
          {cast
            .filter((a) => a.id)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </select>
        <select
          aria-label="My rating"
          value={review.rating}
          onChange={(e) => edit({ ...review, rating: +e.target.value })}
        >
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n ? n + ' / 5' : 'Rate this title'}
            </option>
          ))}
        </select>
        <input
          placeholder="Private review"
          maxLength={500}
          value={review.text}
          onChange={(e) => edit({ ...review, text: e.target.value })}
        />
        <button
          onClick={() => {
            save('reviews', { ...load('reviews'), [key]: { ...review, name } });
            message('Saved to your profile.');
          }}
        >
          Save review
        </button>
        <button
          onClick={() =>
            share(
              name + ' ' + (review.rating ? review.rating + '/5 ' : '') + review.text,
              linkFor(media),
            )
          }
        >
          Share review
        </button>
      </div>
      <p role="status">{status}</p>
      <div className="tools filmography">
        {list.map((x, i) => (
          <button key={i} onClick={() => onOpen(x)}>
            {nameOf(x)} · {(x.release_date || x.first_air_date || '').slice(0, 4)}
          </button>
        ))}
      </div>
    </details>
  );
}
