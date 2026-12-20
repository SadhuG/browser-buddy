const { test, expect, setSetting, openPopupForTab } = require('../e2e/fixtures');
const { openVideo } = require('./live-helpers');
const videos = require('./videos');

// Music tab on real youtube.com: speed per tab, and Keep playing against Tutorial mode and
// One video at a time. Set BB_SHOTS=1 to save popup screenshots to .claude/previews/.
const video = (page) => '#movie_player video';
// Reading during a navigation throws; poll again instead.
const rate = (page) => page.evaluate((s) => document.querySelector(s)?.playbackRate, video(page)).catch(() => null);
const isPlaying = (page) => page.evaluate((s) => !document.querySelector(s).paused, video(page));
const unmute = (page) => page.evaluate((s) => { const v = document.querySelector(s); v.muted = false; v.volume = 0.05; }, video(page));
const play = (page) => page.evaluate((s) => document.querySelector(s).play().catch(() => {}), video(page));
const shot = async (popup, name) => {
  if (!process.env.BB_SHOTS) return;
  await popup.setViewportSize({ width: 390, height: 640 });
  await popup.locator('#youtubeHome .panel').first().screenshot({ path: `.claude/previews/live-${process.env.BB_CHANNEL || 'chromium'}-${name}.png` });
};
const musicOn = async (popup, page) => { await openPopupForTab(popup, page); await popup.locator('#musicToggle').click(); await expect(popup.locator('#speedTitle')).toHaveText('♪ Music'); };
const keepOn = async (popup, page) => { await openPopupForTab(popup, page); await popup.locator('label.toggle:has(#keepPlaying)').click(); await expect(popup.locator('#keepPlaying')).toBeChecked(); };

test('music tab plays at 1x, survives next video and reload, and Use my speed restores', async ({ context, popup }) => {
  await setSetting(popup, 'playbackSpeed', 1.5);
  const a = await openVideo(context, videos.multiDub);
  const b = await openVideo(context, videos.lowQuality);
  await expect.poll(() => rate(a), { timeout: 15000 }).toBe(1.5);
  await expect.poll(() => rate(b), { timeout: 15000 }).toBe(1.5);
  await openPopupForTab(popup, b);
  await expect(popup.locator('#musicToggle')).toHaveText('♪ Music tab');
  await shot(popup, 'normal-dark');
  await musicOn(popup, a);
  await expect(popup.locator('#musicOthers')).toHaveText('Other tabs keep 1.50×.');
  await shot(popup, 'music-dark');
  await popup.evaluate(() => localStorage.setItem('theme', 'light'));
  await openPopupForTab(popup, a);
  await shot(popup, 'music-light');
  await popup.evaluate(() => localStorage.setItem('theme', 'dark'));
  await expect.poll(() => rate(a), { timeout: 15000 }).toBe(1);
  expect(await rate(b)).toBe(1.5);
  await openPopupForTab(popup, b);
  await expect(popup.locator('#speedTitle')).toHaveText('Playback speed');
  await a.goto(`https://www.youtube.com/watch?v=${videos.foreignWithEnglishDub}`, { waitUntil: 'domcontentloaded' });
  await expect.poll(() => rate(a), { timeout: 30000 }).toBe(1);
  await a.reload({ waitUntil: 'domcontentloaded' });
  await expect.poll(() => rate(a), { timeout: 30000 }).toBe(1);
  await openPopupForTab(popup, a);
  await popup.locator('#musicToggle').click();
  await expect(popup.locator('#speedTitle')).toHaveText('Playback speed');
  await expect.poll(() => rate(a), { timeout: 15000 }).toBe(1.5);
});

test('popup on a non-YouTube page has no music button', async ({ context, popup }) => {
  const page = await context.newPage();
  await page.goto('https://example.com/');
  await openPopupForTab(popup, page);
  await expect(popup.locator('#musicToggle')).toBeHidden();
});

test('keep playing: Tutorial mode leaves the music tab playing', async ({ context, popup }) => {
  await setSetting(popup, 'tutorialMode', true);
  const a = await openVideo(context, videos.multiDub);
  await musicOn(popup, a);
  await a.bringToFront(); await play(a);
  await expect.poll(() => isPlaying(a)).toBe(true);
  // Leaving the window, as Tutorial mode sees it (content.js listens for window blur); Playwright's
  // tab switching doesn't send it.
  const leave = () => a.evaluate(() => window.dispatchEvent(new Event('blur')));
  await leave();
  await expect.poll(() => isPlaying(a), { timeout: 10000 }).toBe(false);
  await keepOn(popup, a);
  await a.bringToFront(); await play(a);
  await expect.poll(() => isPlaying(a)).toBe(true);
  await leave();
  await a.waitForTimeout(3000);
  expect(await isPlaying(a)).toBe(true);
});

test('keep playing: One video at a time leaves both tabs playing', async ({ context, popup }) => {
  await setSetting(popup, 'oneVideoAtATime', true);
  const a = await openVideo(context, videos.multiDub);
  await musicOn(popup, a); await keepOn(popup, a);
  await unmute(a); await play(a);
  const b = await openVideo(context, videos.lowQuality);
  await unmute(b);
  await b.waitForTimeout(4000);
  expect(await isPlaying(a)).toBe(true);
  expect(await isPlaying(b)).toBe(true);
});
