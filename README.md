# Artengus

A React and Vite app for discovering movies, series and anime.

## Movie night

On Home, open **Find your mood** to filter the loaded catalog by genre, format and minimum rating. Choose **My List only** to draw from saved titles or **Hide recent plays** to exclude your recent history. **Surprise me** picks a match and **Pick again** avoids repeating the last result when alternatives exist.

The **Because you watched** row ranks titles by shared genres with a recent play, then by rating. Viewing history, saved titles and appearance settings live in this browser.

## Appearance

Open Settings to change the theme, lighting, blur, corner radius and motion. High performance mode enables video on hover. Balanced uses artwork for card previews. Low turns off video previews and effects. Touch users can hold a card for quick actions.

## Development

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

The catalog uses TMDB. A personal TMDB key can be set in Settings. Trailer playback depends on YouTube embed availability. The app falls back to artwork and a limited local catalog if services are unavailable.

## Verification

```sh
npm test
npm run lint
npm run build
npm run test:ui
```

The UI suite starts its own local Vite server and uses an installed Google Chrome browser at desktop and mobile viewport sizes. Live catalog checks require network access.

## My cinema

Use the profile icon beside Settings. Wrapped records title and episode starts, manual series completions and foreground player time from the first use of this version. Profiles keep independent browser data. Switching profiles reloads the tab. Incognito skips new history entries and local progress, but external services can still record requests. Kids mode is a local PIN gate over a parent-selected list. Clearing site data resets it and it cannot filter content inside third-party players.

Play contains a roulette picker, swipe queue, poster quiz and head-to-head voting. World uses the [SVG Maps world map](https://github.com/VictorCazanave/svg-maps) by Victor Cazanave under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) with interactive coloring.

Describe a film in the finder on Home. It combines plot overlap, TMDB results and runtime filters. On browsers with an already available LanguageModel, it can rerank matches and summarize prior episode descriptions. Guesses about scenes and endings are approximate. For You learns genre preferences locally from recent plays, saved picks and battle votes.

The anime schedule uses AniList. Rankings cover the current season. Episode flags use Jikan when MyAnimeList data is available. Missing data leaves indicators blank.

## Playback and installation

Open a regular movie or series player and choose Play local files for direct playback. Select multiple videos in episode order for the next-file countdown. Select WebVTT subtitles for custom captions. The intro button advances 90 seconds. Chromecast-like output uses the browser Remote Playback interface when supported. Some devices cannot cast local files. No video files are uploaded. To resume on another device, transfer the Settings sync code or cloud backup and reopen the same file for the same episode.

Third-party embeds retain their own controls. Failover can detect frame errors or connection timeouts, not errors rendered inside a successfully loaded frame. Previous episode summaries only use earlier entries in the current season. The model may make mistakes.

Build and serve the production app over HTTPS or localhost. Install from the browser menu when available. The app shell and saved lists work offline after first load. Streams require a connection. Run npm run test:cinema after npm run build for the production Chrome smoke tests.

## Optional Firebase setup

Without credentials Friends and Watch party use BroadcastChannel in tabs on the same origin and browser. Create a room, share the code privately and join from the second tab. For playback sync, each participant opens the same title and local video, joins from the native player and selects the host. Timing is approximate. Chat, votes, shared picks and explicitly shared activity are visible to anyone with the code. Leave the room to remove your contributions. Closing a cloud room without leaving can retain them.

For remote rooms and backup, supply your own Firebase project with Google sign-in and Firestore. Authorize your hosting domain. Review and deploy firestore.rules to a dedicated project before enabling it. Set VITE_FIREBASE_CONFIG to the single-line JSON Firebase web app config in .env.local or build environment, then rebuild. Never put service account keys in Vite variables. Friends provides manual backup and restore with one snapshot per Google account. Backing up replaces the last snapshot. Restore replaces the active local profile. Firestore document size limits apply.

Radar can request on-open device reminders. Optional background push uses Firebase Messaging. Set VITE_FIREBASE_VAPID_KEY to the public web push key, enable messaging and install the functions dependencies with npm ci --prefix functions. The scheduled releaseReminders function in functions/index.js requires a separate Firebase deployment with scheduling enabled and may incur costs. Review firebase.json before deploying. No cloud resources are provisioned by the app. In Friends, explicitly register future dates for push after changes to Radar. The latest registration per account covers up to 100 dates, checked hourly in UTC. Keep room codes private and use the stop button to unregister push.
