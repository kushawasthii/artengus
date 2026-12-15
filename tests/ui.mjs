import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const width of [1280, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: width < 768 });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(server.resolvedUrls.local[0]);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const hero = p.locator('.hero-section');
    await hero.waitFor();
    if (width > 768) {
      await p
        .locator('.trailer-layer.playing')
        .waitFor()
        .catch(() => {});
      console.log('Live trailer playing:', await p.locator('.trailer-layer.playing').count());
    }
    await button('Pause preview').click();
    await button('Next featured title').click();
    assert.equal(
      await hero.locator('.hero-dot.active').getAttribute('aria-label'),
      'Show featured title 2',
    );
    await hero.locator('.btn-main-circle').click();
    await hero.locator('[aria-label="Remove from My List"]').waitFor();
    await hero.locator('.btn-main-info').click();
    await p.locator('.title-page,.anime-view').first().waitFor();
    await p.keyboard.press('Escape');
    await button('Settings, Sync & Quick Stream').click();
    for (const id of ['midnight', 'oled', 'crimson', 'ocean', 'custom']) {
      await p.locator('[data-swatch=' + id + ']').click();
      assert.equal(await p.locator('html').getAttribute('data-theme'), id);
    }
    await p.locator('input[type=color]').first().fill('#32efae');
    await button('Close settings').click();
    await p.reload();
    await hero.waitFor();
    assert.equal(await p.locator('html').getAttribute('data-theme'), 'custom');
    assert.equal(
      await p.locator('html').evaluate((el) => el.style.getPropertyValue('--custom-rgb')),
      '50,239,174',
    );
    await button('Surprise me').click();
    const result = p.locator('.night-pick h3');
    const first = await result.innerText();
    await button('Pick again').click();
    assert.notEqual(await result.innerText(), first);
    await button('Make me laugh').click();
    await p.getByLabel('Format', { exact: true }).selectOption('movie');
    await p.getByLabel('Minimum rating').selectOption('7');
    await button('Reset').click();
    await p.getByLabel('My List only').check();
    await button('Surprise me').click();
    await p.locator('.night-pick [aria-pressed=true]').waitFor();
    await button('Find your mood').click();
    if (width > 768) {
      const card = p.locator('.movie-card[tabindex]').first();
      await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await card.hover();
      const popup = p.locator('.floating-preview');
      await popup.waitFor();
      await popup.locator('button').nth(1).click();
      await p.keyboard.press('Escape');
      await popup.waitFor({ state: 'hidden' });
      await card.click();
      await p.locator('.title-page').waitFor();
      await p.keyboard.press('Escape');
    } else {
      const mobileCard = p.locator('.movie-card[tabindex]').first();
      await mobileCard.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const bounds = await mobileCard.boundingBox();
      const touch = await p.context().newCDPSession(p);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: bounds.x + 35, y: bounds.y + 28 }],
      });
      await p.locator('.sheet-dismiss').waitFor();
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.locator('.sheet-dismiss').tap({ position: { x: 10, y: 110 } });
      await p.locator('.mobile-nav-item').nth(1).tap();
      await p.locator('.page-mode').waitFor();
    }
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log(width, 'passed');
    await p.close();
  }
} finally {
  await browser.close();
  await server.close();
}
