import { useState, useRef } from 'react';
import { load, save, nameOf } from '../services/library';
import { isSameMedia } from '../services/storage';
import { discover } from '../services/discovery';

const roll = (arr) =>
  arr
    .map((x) => [Math.random(), x])
    .sort((a, b) => a[0] - b[0])
    .map((x) => x[1]);
export default function Play({ items, watchlist, onToggleWatchlist, open }) {
  const [game, play] = useState('Roulette'),
    [deck, shuffle] = useState(() => roll(items)),
    [answer, guess] = useState(''),
    [spins, spin] = useState(0);
  const start = useRef(null);
  const item = deck[0];
  function next() {
    guess('');
    shuffle(deck.length > 4 ? deck.slice(1) : roll(items));
  }
  function vote(x) {
    save('winners', discover([x, ...load('winners', [])], []).slice(0, 20));
    next();
  }
  function swipe(right) {
    if (right && !watchlist.some((x) => isSameMedia(item, x))) onToggleWatchlist(item);
    next();
  }
  return (
    <>
      <div className="tools">
        {['Roulette', 'Swipe', 'Guess the movie', 'Battles'].map((g) => (
          <button
            key={g}
            aria-pressed={game === g}
            onClick={() => {
              play(g);
              shuffle(roll(items));
              guess('');
            }}
          >
            {g}
          </button>
        ))}
      </div>
      {item && (
        <div className="games">
          {game === 'Roulette' && (
            <>
              <div className="wheel" key={spins} style={{ animationName: spins ? 'wheel' : 'none' }}>
                ★
              </div>
              <button
                onClick={() => {
                  spin(spins + 1);
                  shuffle(roll(items));
                }}
              >
                Spin the wheel
              </button>
              <button onClick={() => open(item)}>{nameOf(item)} →</button>
            </>
          )}
          {game === 'Swipe' && (
            <>
              <div
                className="swipe"
                onPointerDown={(e) => {
                  start.current = e.clientX;
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerUp={(e) => {
                  if (start.current !== null && Math.abs(e.clientX - start.current) > 60)
                    swipe(e.clientX > start.current);
                  start.current = null;
                }}
              >
                <img
                  draggable="false"
                  src={'https://image.tmdb.org/t/p/w500' + item.backdrop_path}
                  alt=""
                />
                <h3>{nameOf(item)}</h3>
              </div>
              <div className="tools">
                <button onClick={() => swipe(false)}>← Skip</button>
                <button onClick={() => swipe(true)}>Save →</button>
              </div>
            </>
          )}
          {game === 'Guess the movie' && (
            <>
              <img src={'https://image.tmdb.org/t/p/w500' + item.backdrop_path} alt="Mystery scene" />
              <div className="tools">
                {deck
                  .slice(0, 4)
                  .sort((a, b) => a.id - b.id)
                  .map((x) => (
                    <button
                      key={x.id}
                      disabled={!!answer}
                      onClick={() => guess(x === item ? 'Correct!' : 'It was ' + nameOf(item))}
                    >
                      {nameOf(x)}
                    </button>
                  ))}
              </div>
              {answer && (
                <>
                  <p>{answer}</p>
                  <button onClick={next}>Next round</button>
                </>
              )}
            </>
          )}
          {game === 'Battles' && (
            <>
              <p>Choose your favorite to train For You.</p>
              <div className="tools">
                {deck.slice(0, 2).map((x) => (
                  <button key={x.id} onClick={() => vote(x)}>
                    <img src={'https://image.tmdb.org/t/p/w500' + x.backdrop_path} alt="" />
                    {nameOf(x)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
