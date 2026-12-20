const { test, expect, openStubVideo } = require('./fixtures');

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

module.exports = { musicTabs, setMusic, tabId };
