// Music tab: one browser tab plays YouTube at 1x while other tabs keep the normal speed, and
// can opt out of being paused (Keep playing). The service worker keeps the per-tab map in
// chrome.storage.session (musicTabs): a tab id key means music is on. Pure helpers, never mutating.
(function (root) {
  const MUSIC_SPEED = 1;
  const OFF = Object.freeze({ music: false, keepPlaying: false });
  const isMap = (map) => !!map && typeof map === 'object' && !Array.isArray(map);

  function stateFor(map, tabId) {
    if (!isMap(map) || !Object.prototype.hasOwnProperty.call(map, String(tabId))) return { ...OFF };
    return { music: true, keepPlaying: map[tabId]?.keepPlaying === true };
  }

  function withoutTab(map, tabId) {
    const next = isMap(map) ? { ...map } : {};
    delete next[String(tabId)];
    return next;
  }

  function withTab(map, tabId, { music, keepPlaying } = {}) {
    const next = withoutTab(map, tabId);
    if (music) next[String(tabId)] = { keepPlaying: !!keepPlaying };
    return next;
  }

  const targetSpeed = (playbackSpeed, state) => (state?.music ? MUSIC_SPEED : playbackSpeed);

  const api = { MUSIC_SPEED, stateFor, withTab, withoutTab, targetSpeed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.BrowserBuddy = root.BrowserBuddy || {}).musicTab = api;
})(globalThis);
