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


