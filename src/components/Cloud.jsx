import { useEffect, useState, useRef, useEffectEvent } from 'react';

import { load, save, nameOf, privateMode } from '../services/library';
import { titleKey } from '../services/discovery';

const config = import.meta.env.VITE_FIREBASE_CONFIG;
const {
  initializeApp,
  getApps,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  getFirestore,
  getDoc,
  setDoc,
  doc,
  onSnapshot,
  collection,
  deleteDoc,
} = config ? await import('../services/cloudClient') : {};
let app;
if (config) {
  try {
    app = getApps()[0] || initializeApp(JSON.parse(config));
  } catch {
    console.warn('Invalid Firebase configuration');
  }
}
const auth = app && getAuth(app),
  db = app && getFirestore(app);
const fields = [
  'artengus_watchlist',
  'artengus_watch_history',
  'reviews',
  'radar',
  'positions',
  'finished',
  'minutes',
  'journal',
  'winners',
];
const token = () => crypto.randomUUID().replaceAll('-', '');
export default function Cloud({ watchlist = [], open, video, positionKey }) {
  const [user, login] = useState(null),
    [msg, say] = useState(''),
    [code, set] = useState(''),
    [room, join] = useState(''),
    [nick, name] = useState(''),
    [chat, text] = useState(''),
    [people, update] = useState({}),
    [follow, sync] = useState('');
  const id = useRef(token()),
    bus = useRef(),
    mine = useRef({});
  const uid = user?.uid || id.current;
  useEffect(() => {
    if (auth)
      return onAuthStateChanged(auth, (account) => {
        login(account);
        if (!account) {
          join('');
          enable(false);
          sync('');
        }
      });
  }, []);
  async function push(enabled) {
    try {
      const ref = doc(db, 'reminders', uid);
      if (!enabled) {
        await deleteDoc(ref);
        say('Background reminders disabled.');
        return;
      }
      const dates = Object.values(load('radar'))
        .map((item) => item.date)
        .filter((d) => d && d >= new Date().toISOString().slice(0, 10))
        .sort()
        .slice(0, 100);
      if (!dates.length) return say('Add upcoming titles to Radar first.');
      if ((await Notification.requestPermission()) !== 'granted') return say('Notifications blocked.');
      const { getMessaging, getToken } = await import('firebase/messaging');
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) return say('Install or load the production app first.');
      const token = await getToken(getMessaging(app), {
        vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
        serviceWorkerRegistration: registration,
      });
      await setDoc(ref, { token, dates, next: dates[0] });
      say('Registered upcoming dates. Update reminders after changing your radar.');
    } catch {
      say('Background reminders unavailable. Check browser and cloud configuration.');
    }
  }
  async function backup(restore) {
    try {
      const ref = doc(db, 'accounts', uid);
      if (restore) {
        const data = (await getDoc(ref)).data();
        if (!data) return say('No backup yet.');
        if (!confirm('Replace this profile’s saved data with your last cloud backup?')) return;
        const snapshot = JSON.parse(data.snapshot);
        for (const key of fields) if (Object.hasOwn(snapshot, key)) save(key, snapshot[key]);
        location.reload();
      } else {
        const snapshot = JSON.stringify(
          Object.fromEntries(
            fields.map((key) => [
              key,
              load(
                key,
                ['journal', 'winners', 'artengus_watchlist', 'artengus_watch_history'].includes(key)
                  ? []
                  : {},
              ),
            ]),
          ),
        );
        await setDoc(ref, { snapshot });
        say('Profile saved to your Google account’s app storage.');
      }
    } catch {
      say('Sync failed. Check Firebase permissions or backup size.');
    }
  }
  useEffect(() => {
    if (!room || (db && !user)) return;
    update({});
    mine.current = { name: nick || 'Guest' };
    if (db) {
      const members = collection(db, 'rooms', room, 'members');
      const stop = onSnapshot(
        members,
        (snap) => update(Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]))),
        () => say('Room unavailable. Check rules and login.'),
      );
      return () => stop();
    }
    const ch = new BroadcastChannel('cinema-' + room);
    bus.current = ch;
    ch.onmessage = ({ data }) => {
      if (data.hello) ch.postMessage({ uid, member: mine.current });
      else update((prev) => ({ ...prev, [data.uid]: data.member }));
    };
    ch.postMessage({ hello: true });
    return () => {
      ch.postMessage({ uid, member: null });
      ch.close();
    };
  }, [room, uid, nick, user]);
  function send(changes) {
    const member = { ...mine.current, ...changes };
    mine.current = member;
    if (db)
      setDoc(doc(db, 'rooms', room, 'members', uid), member).catch(() => say('Could not send update.'));
    else {
      bus.current?.postMessage({ uid, member });
      update((prev) => ({ ...prev, [uid]: member }));
    }
  }
  const transmit = useEffectEvent(send);
  const [broadcast, enable] = useState(false);
  useEffect(() => {
    if (!room || !video || !broadcast) return;
    const player = video.current;
    function emit() {
      transmit({
        playing: { positionKey, time: player.currentTime, paused: player.paused, at: Date.now() },
      });
    }
    const id = setInterval(emit, 5000);
    const events = ['play', 'pause', 'seeked'];
    events.forEach((e) => player.addEventListener(e, emit));
    emit();
    return () => {
      events.forEach((e) => player.removeEventListener(e, emit));
      clearInterval(id);
    };
  }, [room, video, broadcast, positionKey]);
  const signal = people[follow]?.playing;
  useEffect(() => {
    if (!video || !signal || signal.positionKey !== positionKey || Date.now() - signal.at > 20000)
      return;
    const player = video.current;
    const target = signal.time + (signal.paused ? 0 : Math.max(0, Date.now() - signal.at) / 1000);
    if (Number.isFinite(target) && Math.abs(player.currentTime - target) > 1.5)
      player.currentTime = target;
    if (signal.paused) player.pause();
    else player.play().catch(() => say('Press play once to allow sync.'));
  }, [video, signal, positionKey]);
  const members = Object.entries(people)
    .filter(([, m]) => m && typeof m.name === 'string')
    .map(([id, m]) => [
      id,
      {
        ...m,
        activity: typeof m.activity === 'string' ? m.activity : '',
        lines: Array.isArray(m.lines)
          ? m.lines.filter((l) => typeof l?.body === 'string').slice(-30)
          : [],
        picks: Array.isArray(m.picks)
          ? m.picks.filter((x) => Number.isSafeInteger(x?.id) && typeof x.title === 'string').slice(-30)
          : [],
      },
    ]);
  const picks = new Map();
  for (const [, m] of members) for (const x of m.picks || []) picks.set(titleKey(x), x);
  const lines = members
    .flatMap(([, m]) => (m.lines || []).map((l) => ({ ...l, name: m.name })))
    .sort((a, b) => a.at - b.at);
  async function leave() {
    if (db)
      try {
        await deleteDoc(doc(db, 'rooms', room, 'members', uid));
      } catch {
        say('Could not remove shared data.');
        return;
      }
    enable(false);
    sync('');
    join('');
    update({});
  }
  return (
    <div className="community">
      <p role="status">{msg}</p>
      {!app && (
        <p>
          Local mode · rooms connect tabs of this browser. Google sign-in and remote rooms require
          Firebase configuration.
        </p>
      )}
      {app && !user ? (
        <button
          onClick={() =>
            signInWithPopup(auth, new GoogleAuthProvider()).catch(() => say('Sign-in failed.'))
          }
        >
          Sign in with Google
        </button>
      ) : (
        <>
          {user && !room && (
            <div className="tools">
              {user.email}
              <button onClick={() => backup(false)}>Back up profile</button>
              <button onClick={() => backup(true)}>Restore profile</button>
              {import.meta.env.VITE_FIREBASE_VAPID_KEY && (
                <>
                  <button onClick={() => push(true)}>Send radar dates for push reminders</button>
                  <button onClick={() => push(false)}>Stop push reminders</button>
                </>
              )}
              <button onClick={() => signOut(auth)}>Sign out</button>
            </div>
          )}
          {!room ? (
            <>
              <p>
                Anyone with the room code can read shared picks, votes and chat. Use a nickname. Leave
                the room to remove your contributions.
              </p>
              <div className="tools">
                <input
                  placeholder="Nickname"
                  maxLength={22}
                  value={nick}
                  onChange={(e) => name(e.target.value)}
                />
                <button onClick={() => join(token())}>Create room</button>
                <input
                  aria-label="Room code"
                  placeholder="Room code"
                  value={code}
                  onChange={(e) => set(e.target.value.trim())}
                />
                <button disabled={!/^[a-f0-9]{32}$/.test(code)} onClick={() => join(code)}>
                  Join room
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="tools">
                <code>{room}</code>
                <button
                  onClick={() =>
                    navigator.clipboard.writeText(room).catch(() => say('Select the room code to copy.'))
                  }
                >
                  Copy code
                </button>
                <button onClick={leave}>Leave room</button>
              </div>
              {video && (
                <>
                  <p>
                    Everyone opens the same local video for the same title and episode. Only playback
                    timing is shared.
                  </p>
                  <div className="tools">
                    <button
                      disabled={!!follow}
                      aria-pressed={broadcast}
                      onClick={() => {
                        if (broadcast) send({ playing: null });
                        enable(!broadcast);
                      }}
                    >
                      {broadcast ? 'Stop hosting' : 'Host playback'}
                    </button>
                    <select
                      aria-label="Follow host"
                      disabled={broadcast}
                      value={follow}
                      onChange={(e) => sync(e.target.value)}
                    >
                      <option value="">Independent playback</option>
                      {members
                        .filter(([key, m]) => key !== uid && m.playing?.positionKey === positionKey)
                        .map(([key, m]) => (
                          <option value={key} key={key}>
                            {m.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </>
              )}
              {!privateMode() && load('artengus_watch_history', [])[0] && (
                <button
                  onClick={() => send({ activity: nameOf(load('artengus_watch_history', [])[0]) })}
                >
                  Share latest play
                </button>
              )}
              {members.map(
                ([key, m]) =>
                  m.activity && (
                    <p key={key}>
                      {m.name} played {m.activity}
                    </p>
                  ),
              )}
              <div className="chat">
                {lines.map((l, i) => (
                  <p key={i}>
                    <strong>{l.name}</strong> {l.body}
                  </p>
                ))}
              </div>
              <form
                className="tools"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (chat.trim())
                    send({
                      lines: [...(mine.current.lines || []), { body: chat, at: Date.now() }].slice(-30),
                    });
                  text('');
                }}
              >
                <input
                  aria-label="Message"
                  placeholder="Message"
                  value={chat}
                  maxLength={280}
                  onChange={(e) => text(e.target.value)}
                />
                <button>Send</button>
              </form>
              {watchlist.length > 0 && (
                <select
                  aria-label="Add a shared pick"
                  value=""
                  onChange={(e) => {
                    const item = watchlist[+e.target.value];
                    send({
                      picks: [
                        ...(mine.current.picks || []),
                        { id: item.id, title: nameOf(item), media_type: item.media_type || 'movie' },
                      ].slice(-30),
                    });
                  }}
                >
                  <option value="" disabled>
                    Add from My List
                  </option>
                  {watchlist.map((x, i) => (
                    <option key={i} value={i}>
                      {nameOf(x)}
                    </option>
                  ))}
                </select>
              )}
              {[...picks].map(([key, item]) => (
                <div className="tools" key={key}>
                  <button
                    onClick={() =>
                      open?.({
                        id: Number(item.id),
                        media_type: item.media_type === 'tv' ? 'tv' : 'movie',
                      })
                    }
                  >
                    {item.title}
                  </button>
                  <button aria-pressed={mine.current.vote === key} onClick={() => send({ vote: key })}>
                    Vote · {members.filter(([, m]) => m.vote === key).length}
                  </button>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
