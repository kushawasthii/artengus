import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { preview } from 'vite';
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const url = server.resolvedUrls.local[0];
const errors = [];
const page = async () => {
  const p = await context.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(8000);
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  return p;
};
const click = (p, name) => p.getByRole('button', { name, exact: true }).click();
try {
  const a = await page();
  await a
    .getByLabel('Describe a movie')
    .fill('A mind-bending thriller like Interstellar, under 2 hours, with a shocking ending.');
  await click(a, 'Find a film');
  await a.locator('.finder .movie-card[tabindex]').first().waitFor({ timeout: 25000 });
  await a.locator('.finder .movie-card[tabindex]').first().click();
  await a.locator('.title-tools summary').click();
  await a.getByLabel('My rating').selectOption('4');
  await a.getByPlaceholder('Private review').fill('Excellent pacing');
  await click(a, 'Save review');
  await a.getByText('Saved to your profile.').waitFor();
  await a.keyboard.press('Escape');
  await a.locator('.title-page').waitFor({ state: 'hidden' });
  console.log('Natural language finder and private reviews passed');
  await click(a, 'My cinema');
  await a.getByText('Your cinema journey').waitFor();
  await click(a.locator('.tabs'), 'Play');
  await click(a, 'Spin the wheel');
  await click(a, 'Guess the movie');
  await click(a, 'World');
  await a.getByLabel('Country', { exact: true }).selectOption('in');
  await click(a, 'Friends');
  await click(a, 'Create room');
  const code = await a.locator('.community code').innerText();
  const b = await page();
  await click(b, 'My cinema');
  await click(b, 'Friends');
  await b.getByLabel('Room code').fill(code);
  await click(b, 'Join room');
  await b.getByLabel('Message', { exact: true }).fill('Movie night');
  await click(b, 'Send');
  await a.locator('.chat').getByText('Movie night', { exact: false }).waitFor();
  console.log('Dashboard, games, world map and room chat passed');
  await click(b, 'Leave room');
  await b.close();
  await click(a.locator('.studio'), 'Close');
  await a.locator('.hero-section .btn-main-circle').click();
  await a.waitForFunction(
    () => JSON.parse(localStorage.getItem('artengus_watchlist') || '[]').length === 1,
  );
  await click(a, 'My cinema');
  await click(a, 'Profiles');
  await a.getByLabel('New profile name').fill('Guest');
  await click(a, 'Create profile');
  await a.waitForFunction(
    () => localStorage.getItem(sessionStorage.getItem('viewer') + '_artengus_watchlist') === '[]',
  );
  await click(a, 'My cinema');
  await click(a, 'Profiles');
  await click(a, 'Main');
  await a.waitForFunction(() => sessionStorage.getItem('viewer') === 'main');
  await context.setOffline(true);
  await a.goto(url + '#/watchlist', { waitUntil: 'domcontentloaded' });
  await a.reload({ waitUntil: 'domcontentloaded' });
  await a.locator('.movie-card[tabindex]').first().waitFor();
  console.log('Profile isolation and offline My List passed');
  await context.setOffline(false);
  await click(a, 'My cinema');
  await click(a, 'Profiles');
  await a.locator('.studio button[aria-pressed=false]').last().click();
  await a.getByLabel('Kids exit PIN').fill('2468');
  await click(a, 'Start kids mode');
  await a.getByText('Family picks').waitFor();
  await a.getByPlaceholder('Parent PIN').fill('1111');
  await click(a, 'Leave kids mode');
  await a.getByText('Incorrect PIN', { exact: false }).waitFor();
  await a.getByPlaceholder('Parent PIN').fill('2468');
  await click(a, 'Leave kids mode');
  await a.getByLabel('My cinema', { exact: true }).waitFor();
  console.log('Kids allowlist and PIN exit passed');
  await a.route('https://1embed.lol/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>Test provider</p>' }),
  );
  await a.bringToFront();
  await a.setViewportSize({ width: 1280, height: 800 });
  await a.goto(url + '#/watch/movie/693134', { waitUntil: 'domcontentloaded' });
  await click(a, 'Theater');
  await a.getByLabel('Sleep timer').selectOption('15');
  await click(a, 'Exit theater');
  const data = await a.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 180;
    const stream = canvas.captureStream(10),
      rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((resolve) => (rec.onstop = resolve));
    rec.start();
    for (let i = 0; i < 8; i++) {
      canvas.getContext('2d').fillRect(i * 5, 1, 5, 10);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    rec.stop();
    await done;
    return Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()));
  });
  await a
    .locator('input[accept="video/*"]')
    .setInputFiles({ name: 'test.webm', mimeType: 'video/webm', buffer: Buffer.from(data) });
  assert.ok(data.length > 100, 'Expected a recorded WebM clip');
  await a
    .waitForFunction(() => document.querySelector('.native>video')?.videoWidth === 320)
    .catch(async (error) => {
      console.log(
        errors,
        await a
          .locator('.native')
          .evaluateAll((nodes) =>
            nodes.map((n) => [n.textContent, n.querySelector('video').error?.message]),
          ),
      );
      throw error;
    });
  await a.getByLabel('Playback speed').selectOption('1.5');
  assert.equal(await a.locator('.native>video').evaluate((v) => v.playbackRate), 1.5);
  console.log('Theater, sleep timer and native video speed passed');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
