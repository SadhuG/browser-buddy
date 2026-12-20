const { test, expect, openStubVideo, setSetting, openPopupForTab, openPages } = require('./fixtures');

const musicTabs = (popup) => popup.evaluate(async () => (await chrome.storage.session.get('musicTabs')).musicTabs ?? {});
const tabId = (popup, id) => popup.evaluate(async (v) => (await chrome.tabs.query({ url: `https://www.youtube.com/watch?v=${v}` }))[0]?.id, id);
const keepToggle = (popup) => popup.locator('label.toggle:has(#keepPlaying)');

async function popupOnVideo(context, popup, id = 'a1') {
  await setSetting(popup, 'playbackSpeed', 1.5);
  const page = await openStubVideo(context, { id });
  await openPopupForTab(popup, page);
  return page;
}

test('the music button is hidden off YouTube', async ({ context, popup }) => {
  const [page] = await openPages(context, ['https://dupes.test/a']);
  await openPopupForTab(popup, page);
  await expect(popup.locator('#speedTitle')).toHaveText('Playback speed');
  await expect(popup.locator('#musicToggle')).toBeHidden();
  await expect(popup.locator('#speedDelta')).toHaveCount(0);
});

test('music mode swaps the speed body', async ({ context, popup }) => {
  await popupOnVideo(context, popup);
  await expect(popup.locator('#musicToggle')).toHaveText('♪ Music tab');
  await popup.locator('#musicToggle').click();
  await expect(popup.locator('#speedTitle')).toHaveText('♪ Music');
  await expect(popup.locator('#musicToggle')).toHaveText('Use my speed');
  await expect(popup.locator('#musicToggle')).toBeFocused();
  await expect(popup.locator('.speed-body')).toBeHidden();
  await expect(popup.locator('#musicBody')).toBeVisible();
  await expect(popup.locator('#musicBody')).toContainText('This tab');
  await expect(popup.locator('#musicBody')).toContainText('1.00×');
  await expect(popup.locator('#musicOthers')).toHaveText('Other tabs keep 1.50×.');
  await expect(popup.locator('#keepPlayingRow')).toBeVisible();
  await expect(popup.locator('#keepPlayingTitle')).toHaveText('Keep playing');
  await expect(popup.locator('#keepPlayingDescription')).toHaveText("Don't pause when you leave this tab or start another video.");
  await expect(popup.locator('#keepPlaying')).not.toBeChecked();
  expect(await musicTabs(popup)).toEqual({ [await tabId(popup, 'a1')]: { keepPlaying: false } });
});

test('reopening the popup on the music tab shows music mode', async ({ context, popup }) => {
  const page = await popupOnVideo(context, popup);
  await popup.locator('#musicToggle').click();
  await expect(popup.locator('#speedTitle')).toHaveText('♪ Music');
  await openPopupForTab(popup, page);
  await expect(popup.locator('#speedTitle')).toHaveText('♪ Music');
  await expect(popup.locator('#musicBody')).toBeVisible();
});

test('keep playing switch stores keepPlaying', async ({ context, popup }) => {
  await popupOnVideo(context, popup);
  await popup.locator('#musicToggle').click();
  await keepToggle(popup).click();
  await expect(popup.locator('#keepPlaying')).toBeChecked();
  const id = await tabId(popup, 'a1');
  await expect.poll(() => musicTabs(popup)).toEqual({ [id]: { keepPlaying: true } });
});

test('use my speed returns to normal and clears keep playing', async ({ context, popup }) => {
  await popupOnVideo(context, popup);
  await popup.locator('#musicToggle').click();
  await keepToggle(popup).click();
  await expect(popup.locator('#keepPlaying')).toBeChecked();
  await popup.locator('#musicToggle').click();
  await expect(popup.locator('#speedTitle')).toHaveText('Playback speed');
  await expect(popup.locator('#musicToggle')).toHaveText('♪ Music tab');
  await expect(popup.locator('.speed-body')).toBeVisible();
  await expect(popup.locator('#musicBody')).toBeHidden();
  await expect(popup.locator('#keepPlayingRow')).toBeHidden();
  await expect.poll(() => musicTabs(popup)).toEqual({});
  await popup.locator('#musicToggle').click();
  await expect(popup.locator('#keepPlaying')).not.toBeChecked();
});

test('another tab shows normal mode', async ({ context, popup }) => {
  await popupOnVideo(context, popup, 'a1');
  await popup.locator('#musicToggle').click();
  await expect(popup.locator('#speedTitle')).toHaveText('♪ Music');
  const b = await openStubVideo(context, { id: 'b1' });
  await openPopupForTab(popup, b);
  await expect(popup.locator('#speedTitle')).toHaveText('Playback speed');
  await expect(popup.locator('#musicToggle')).toHaveText('♪ Music tab');
});

test('use browser buddy setting keeps keyboard focus in music mode', async ({ context, popup }) => {
  const page = await popupOnVideo(context, popup);
  await popup.locator('#musicToggle').click();
  await expect(popup.locator('#speedTitle')).toHaveText('♪ Music');
  await page.click('video');
  await page.evaluate(() => { document.querySelector('video').playbackRate = 2; });
  await openPopupForTab(popup, page);
  const note = popup.locator('.touch-note[data-setting=speed]');
  await expect(note).toContainText('This video: 2× set in player');
  await note.locator('.use-bb-setting').click();
  await expect(popup.locator('#musicToggle')).toBeFocused();
});

test('a music change the worker did not store leaves the popup unchanged', async ({ context, popup }) => {
  await popupOnVideo(context, popup);
  await popup.evaluate(() => { chrome.runtime.sendMessage = () => Promise.resolve(null); });
  await popup.locator('#musicToggle').click();
  await expect(popup.locator('#speedTitle')).toHaveText('Playback speed');
  await expect(popup.locator('#musicToggle')).toHaveText('♪ Music tab');
  await expect(popup.locator('.speed-body')).toBeVisible();
});
