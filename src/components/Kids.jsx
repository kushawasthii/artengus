import { useState } from 'react';
import { nameOf } from '../services/library';
import { getMediaType, writeStorage } from '../services/storage';
import { digest } from '../services/library';
import { buildEmbedUrl, PLAYER_SANDBOX } from '../services/embed';
export default function Kids({ lock }) {
  const [pin, set] = useState(''),
    [current, choose] = useState(null),
    [error, say] = useState('');
  return (
    <main className="studio kids">
      <h1>Family picks</h1>
      <div className="tools">
        {lock.approved.map((item, i) => (
          <button key={i} onClick={() => choose(item)}>
            {nameOf(item)}
          </button>
        ))}
      </div>
      {current && (
        <>
          <iframe
            title={nameOf(current)}
            sandbox={PLAYER_SANDBOX}
            allowFullScreen
            src={buildEmbedUrl({
              mediaType: getMediaType(current),
              tmdbId: current.id,
              season: 1,
              episode: 1,
            })}
          />
          <button onClick={() => choose(null)}>Stop</button>
        </>
      )}
      <form
        className="tools"
        onSubmit={async (e) => {
          e.preventDefault();
          if ((await digest(pin)) === lock.pin) {
            writeStorage('kidsLock', null);
            location.hash = '/home';
            location.reload();
          } else say('Incorrect PIN');
        }}
      >
        <input
          type="password"
          placeholder="Parent PIN"
          value={pin}
          onChange={(e) => set(e.target.value)}
        />
        <button>Leave kids mode</button>
        {error}
      </form>
    </main>
  );
}
