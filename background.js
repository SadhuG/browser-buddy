importScripts('lib/one-video.js', 'lib/music-tab.js');
let lastActiveYoutubeTabId = null;
// The YouTube pages content.js runs on (manifest.json): youtube.com and its subdomains, minus YouTube Music.
function isYoutube(url) {
  try { const host = new URL(url).hostname; return /(^|\.)youtube\.com$/.test(host) && host !== 'music.youtube.com'; } catch (_) { return false; }
}

async function notify(tabId, type) {
  if (!tabId) return;
  try { await chrome.tabs.sendMessage(tabId, { type }); } catch (_) { /* no injected script */ }
}

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const previous = lastActiveYoutubeTabId;
  try {
    const tab = await chrome.tabs.get(tabId);
    if (previous && previous !== tabId) await notify(previous, 'FOCUS_LOST');
    if (isYoutube(tab.url)) { lastActiveYoutubeTabId = tabId; await notify(tabId, 'FOCUS_GAINED'); }
  } catch (_) { /* tab disappeared */ }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return notify(lastActiveYoutubeTabId, 'FOCUS_LOST');
  try {
    const [tab] = await chrome.tabs.query({ active: true, windowId });
    if (tab && isYoutube(tab.url)) { lastActiveYoutubeTabId = tab.id; await notify(tab.id, 'FOCUS_GAINED'); }
  } catch (_) { /* window disappeared */ }
});

// One video at a time (lib/one-video.js): YouTube tabs report audible playback; this keeps the
// shared state in session storage (it outlives the worker going idle) and pauses/resumes tabs.
// Events run one at a time so state reads and writes never interleave.
const oneVideo = globalThis.BrowserBuddy.oneVideo;
let oneVideoQueue = Promise.resolve();
const enqueueOneVideo = (event) => { oneVideoQueue = oneVideoQueue.then(() => handleOneVideo(event)).catch(() => {}); return oneVideoQueue; };
const clearOneVideo = () => chrome.storage.session.remove('oneVideo');

async function handleOneVideo(event) {
  const { oneVideoAtATime, oneVideoResume, tutorialMode } = await chrome.storage.local.get(['oneVideoAtATime', 'oneVideoResume', 'tutorialMode']);
  // Tutorial mode wins: while it's on, this feature does nothing.
  if (!oneVideoAtATime || tutorialMode) return clearOneVideo();
  const { oneVideo: saved } = await chrome.storage.session.get('oneVideo');
  const { state, actions } = oneVideo.reduce(saved, event, oneVideoResume);
  await chrome.storage.session.set({ oneVideo: state });
  for (const action of actions) {
    if (action.type === 'pause') {
      try { await chrome.tabs.sendMessage(action.tabId, { type: 'ONE_VIDEO_PAUSE' }); } catch (_) { /* tab gone */ }
    } else {
      let resumed = false;
      try { resumed = await chrome.tabs.sendMessage(action.tabId, { type: 'ONE_VIDEO_RESUME' }); } catch (_) { /* tab gone */ }
      // It can't play any more (closed, moved off the video): give the next waiting tab its turn.
      if (resumed !== true) await handleOneVideo({ type: resumed === 'paused' ? 'paused' : 'closed', tabId: action.tabId });
    }
  }
}

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'ONE_VIDEO_EVENT' || !sender.tab?.id) return;
  if (['started', 'paused', 'finished'].includes(message.event)) enqueueOneVideo({ type: message.event, tabId: sender.tab.id });
  // The tab left the video page for another YouTube page: done with that video, as if closed.
  else if (message.event === 'left') enqueueOneVideo({ type: 'closed', tabId: sender.tab.id });
});
chrome.tabs.onRemoved.addListener((tabId) => enqueueOneVideo({ type: 'closed', tabId }));
// Leaving YouTube in a tab ends its video just like closing the tab.
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => { if (changeInfo.url && !isYoutube(changeInfo.url)) enqueueOneVideo({ type: 'closed', tabId }); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.oneVideoAtATime?.newValue === false || changes.tutorialMode?.newValue === true) oneVideoQueue = oneVideoQueue.then(clearOneVideo).catch(() => {});
});

// Music tab (lib/music-tab.js): per-tab state in session storage (musicTabs), changed by the
// popup, read by content.js on load, and pushed to the tab when it changes. Writes run one at a time.
const musicTab = globalThis.BrowserBuddy.musicTab;
let musicQueue = Promise.resolve();
const enqueueMusic = (work) => { const run = musicQueue.then(work); musicQueue = run.catch(() => {}); return run; };
const readMusicTabs = async () => (await chrome.storage.session.get('musicTabs')).musicTabs;
async function setMusicTab(tabId, music, keepPlaying) {
  const map = musicTab.withTab(await readMusicTabs(), tabId, { music, keepPlaying });
  await chrome.storage.session.set({ musicTabs: map });
  const state = musicTab.stateFor(map, tabId);
  try { await chrome.tabs.sendMessage(tabId, { type: 'MUSIC_TAB_UPDATED', ...state }); } catch (_) { /* no content script */ }
  return state;
}
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'SET_MUSIC_TAB' && Number.isInteger(message.tabId)) {
    enqueueMusic(() => setMusicTab(message.tabId, !!message.music, !!message.keepPlaying)).then(sendResponse, () => sendResponse(null));
    return true;
  }
  if (message?.type === 'GET_MUSIC_TAB' && sender.tab?.id) {
    enqueueMusic(async () => musicTab.stateFor(await readMusicTabs(), sender.tab.id)).then(sendResponse, () => sendResponse(null));
    return true;
  }
});
chrome.tabs.onRemoved.addListener((tabId) => enqueueMusic(async () => {
  const map = await readMusicTabs();
  if (map && String(tabId) in map) await chrome.storage.session.set({ musicTabs: musicTab.withoutTab(map, tabId) });
}));
