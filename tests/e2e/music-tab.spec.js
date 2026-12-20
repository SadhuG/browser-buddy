const { test, expect, openStubVideo, setSetting, tabStatus } = require('./fixtures');

const musicTabs = (popup) => popup.evaluate(async () => (await chrome.storage.session.get('musicTabs')).musicTabs ?? {});
const setMusic = (popup, tabId, music, keepPlaying = false) =>
  popup.evaluate((a) => chrome.runtime.sendMessage({ type: 'SET_MUSIC_TAB', ...a }), { tabId, music, keepPlaying });
const tabId = (popup, id) => popup.evaluate(async (v) => (await chrome.tabs.query({ url: `https://www.youtube.com/watch?v=${v}` }))[0]?.id, id);

test.describe('state', () => {
  test('SET_MUSIC_TAB stores the tab and replies with its state', async ({ context, popup }) => {
    await openStubVideo(context, { id: 'a1' });
    const id = await tabId(popup, 'a1');
    expect(await setMusic(popup, id, true, true)).toEqual({ music: true, keepPlaying: true });
    expect(await musicTabs(popup)).toEqual({ [id]: { keepPlaying: true } });
  });

  test('turning music off removes the tab', async ({ context, popup }) => {
    await openStubVideo(context, { id: 'a1' });
    const id = await tabId(popup, 'a1');
    await setMusic(popup, id, true, true);
    expect(await setMusic(popup, id, false, true)).toEqual({ music: false, keepPlaying: false });
    expect(await musicTabs(popup)).toEqual({});
  });

  test('closing the tab removes its state', async ({ context, popup }) => {
    const page = await openStubVideo(context, { id: 'a1' });
    const id = await tabId(popup, 'a1');
    await setMusic(popup, id, true);
    expect(await musicTabs(popup)).toEqual({ [id]: { keepPlaying: false } });
    await page.close();
    await expect.poll(() => musicTabs(popup)).toEqual({});
  });
});

const rate = (page) => page.evaluate(() => document.querySelector('video').playbackRate);
const setRate = (page, value) => page.evaluate((v) => { document.querySelector('video').playbackRate = v; }, value);
const userSetRate = async (page, value) => { await page.click('video'); await setRate(page, value); };

test.describe('speed', () => {
  async function openTwo(context, popup) {
    await setSetting(popup, 'playbackSpeed', 1.5);
    const a = await openStubVideo(context, { id: 'a1' });
    const b = await openStubVideo(context, { id: 'b1' });
    await expect.poll(() => rate(a)).toBe(1.5);
    await expect.poll(() => rate(b)).toBe(1.5);
    return { a, b, idA: await tabId(popup, 'a1') };
  }

  test('a music tab plays at 1x while another tab keeps the normal speed', async ({ context, popup }) => {
    const { a, b, idA } = await openTwo(context, popup);
    await setMusic(popup, idA, true);
    await expect.poll(() => rate(a)).toBe(1);
    expect(await rate(b)).toBe(1.5);
  });

  test('music holds on the next video in the same tab', async ({ context, popup }) => {
    const { a, idA } = await openTwo(context, popup);
    await setMusic(popup, idA, true);
    await expect.poll(() => rate(a)).toBe(1);
    await a.evaluate(() => window.__bbStub.loadVideo('stub2'));
    await a.waitForTimeout(500);
    await expect.poll(() => rate(a)).toBe(1);
  });

  test('music survives a reload', async ({ context, popup }) => {
    const { a, idA } = await openTwo(context, popup);
    await setMusic(popup, idA, true);
    await expect.poll(() => rate(a)).toBe(1);
    await a.reload();
    await a.waitForTimeout(500);
    await expect.poll(() => rate(a)).toBe(1);
  });

  test('changing the normal speed leaves the music tab at 1x', async ({ context, popup }) => {
    const { a, b, idA } = await openTwo(context, popup);
    await setMusic(popup, idA, true);
    await expect.poll(() => rate(a)).toBe(1);
    await setSetting(popup, 'playbackSpeed', 1.25);
    await expect.poll(() => rate(b)).toBe(1.25);
    expect(await rate(a)).toBe(1);
  });

  test('turning music on clears a speed touch', async ({ context, popup }) => {
    const { a, idA } = await openTwo(context, popup);
    await userSetRate(a, 2);
    await expect.poll(async () => (await tabStatus(popup, a)).touched.speed).toBe(2);
    await setMusic(popup, idA, true);
    await expect.poll(() => rate(a)).toBe(1);
    await expect.poll(async () => (await tabStatus(popup, a)).touched.speed).toBeUndefined();
  });

  test('turning music off returns to the normal speed', async ({ context, popup }) => {
    const { a, idA } = await openTwo(context, popup);
    await setMusic(popup, idA, true);
    await expect.poll(() => rate(a)).toBe(1);
    await setMusic(popup, idA, false);
    await expect.poll(() => rate(a)).toBe(1.5);
  });
});


test.describe('keep playing', () => {
  const open = (context, id) => openStubVideo(context, { id, config: { media: { seconds: 30 } } });
  const play = (page) => page.evaluate(() => document.querySelector('video').play());
  const isPlaying = (page) => page.evaluate(() => !document.querySelector('video').paused);
  // Leaving the tab, as Tutorial mode sees it (content.js listens for window blur).
  const leave = (page) => page.evaluate(() => window.dispatchEvent(new Event('blur')));
  async function openPlaying(context, popup, id, { music = false, keepPlaying = false } = {}) {
    const page = await open(context, id);
    if (music) await setMusic(popup, await tabId(popup, id), true, keepPlaying);
    await play(page);
    await expect.poll(() => isPlaying(page)).toBe(true);
    return page;
  }

  test('a music tab without keep playing still pauses on leave in Tutorial mode', async ({ context, popup }) => {
    await setSetting(popup, 'tutorialMode', true);
    const a = await openPlaying(context, popup, 'a1', { music: true });
    await leave(a);
    await expect.poll(() => isPlaying(a)).toBe(false);
  });

  test('keep playing: leaving the tab does not pause it in Tutorial mode', async ({ context, popup }) => {
    await setSetting(popup, 'tutorialMode', true);
    const a = await openPlaying(context, popup, 'a1', { music: true, keepPlaying: true });
    await leave(a);
    await a.waitForTimeout(1000);
    expect(await isPlaying(a)).toBe(true);
  });

  test.describe('with one video at a time', () => {
    test.beforeEach(async ({ popup }) => { await setSetting(popup, 'oneVideoAtATime', true); });

    test('keep playing: starting another video does not pause the music tab', async ({ context, popup }) => {
      const a = await openPlaying(context, popup, 'a1', { music: true, keepPlaying: true });
      const b = await openPlaying(context, popup, 'b1');
      await b.waitForTimeout(1500);
      expect(await isPlaying(a)).toBe(true);
      expect(await isPlaying(b)).toBe(true);
    });

    test('keep playing: the music tab does not pause another video', async ({ context, popup }) => {
      const b = await openPlaying(context, popup, 'b1');
      await openPlaying(context, popup, 'a1', { music: true, keepPlaying: true });
      await b.waitForTimeout(1500);
      expect(await isPlaying(b)).toBe(true);
    });

    test('turning keep playing on releases a video waiting on this tab', async ({ context, popup }) => {
      const a = await openPlaying(context, popup, 'a1');
      const b = await openPlaying(context, popup, 'b1');
      await expect.poll(() => isPlaying(a)).toBe(false);
      await setMusic(popup, await tabId(popup, 'b1'), true, true);
      await expect.poll(() => isPlaying(a)).toBe(true);
      expect(await isPlaying(b)).toBe(true);
    });

    test('a waiting music tab turned to keep playing is not resumed later', async ({ context, popup }) => {
      const a = await openPlaying(context, popup, 'a1');
      const b = await openPlaying(context, popup, 'b1');
      await expect.poll(() => isPlaying(a)).toBe(false);
      await setMusic(popup, await tabId(popup, 'a1'), true, true);
      await a.waitForTimeout(500);
      await b.close();
      await a.waitForTimeout(2000);
      expect(await isPlaying(a)).toBe(false);
    });
  });
});

test.describe('keep playing across reloads', () => {
  test.beforeEach(async ({ popup }) => { await setSetting(popup, 'oneVideoAtATime', true); });
  const open = (context, id) => openStubVideo(context, { id, config: { media: { seconds: 30 } } });
  const play = (page) => page.evaluate(() => document.querySelector('video').play());
  const isPlaying = (page) => page.evaluate(() => !document.querySelector('video').paused);
  const countPauses = (page) => page.evaluate(() => { window.__pauses = 0; document.querySelector('video').addEventListener('pause', () => { window.__pauses++; }); });

  test('a keep playing tab that starts right after a reload never pauses another video', async ({ context, popup }) => {
    const b = await open(context, 'b1');
    await play(b);
    await expect.poll(() => isPlaying(b)).toBe(true);
    await countPauses(b);
    const a = await open(context, 'a1');
    await setMusic(popup, await tabId(popup, 'a1'), true, true);
    await a.addInitScript(() => document.addEventListener('loadedmetadata', (e) => e.target.play().catch(() => {}), true));
    await a.reload();
    await expect.poll(() => isPlaying(a)).toBe(true);
    await a.waitForTimeout(1500);
    expect(await isPlaying(b)).toBe(true);
    expect(await b.evaluate(() => window.__pauses)).toBe(0);
  });

  test('a tab reloaded and then set to keep playing is not paused by its old page', async ({ context, popup }) => {
    const a = await open(context, 'a1');
    await play(a);
    await expect.poll(() => isPlaying(a)).toBe(true);
    await a.waitForTimeout(300);
    await a.reload();
    await setMusic(popup, await tabId(popup, 'a1'), true, true);
    await play(a);
    await expect.poll(() => isPlaying(a)).toBe(true);
    const c = await open(context, 'c1');
    await play(c);
    await expect.poll(() => isPlaying(c)).toBe(true);
    await c.waitForTimeout(1500);
    expect(await isPlaying(a)).toBe(true);
  });
});
