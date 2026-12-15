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
