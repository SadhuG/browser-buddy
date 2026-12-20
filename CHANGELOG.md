# Changelog

## v1.4.0

Release: 2026-11-26

### Added

- Music tab (YouTube). In the Playback speed panel, **♪ Music tab** makes the current browser tab play at 1×, while other YouTube tabs keep your speed. It lasts for every video in that tab until you close it, and a speed you pick in YouTube's player still holds for that video. **Keep playing**, shown in music mode and off by default, stops Tutorial mode from pausing that tab when you leave it, and takes it out of One video at a time: it neither pauses nor gets paused. The panel's speed chip is gone; the big number already shows your speed.
- One video at a time (YouTube, off by default). Starting a video in one tab pauses the video playing in another. When the new video ends, its tab closes, or you leave it for another page, Browser Buddy tries to resume a video it paused. That tab must still show the same viewing of the same video (not reloaded or moved to another video), and the video must be able to play with sound. Otherwise, Browser Buddy tries the next waiting tab. Pausing a video yourself resumes nothing, even while an automatic resume is buffering. Turning the feature off clears any pending resume timeout. With three or more videos, choose whether the previous video or the first one comes back. Muted videos don't count, and Tutorial mode takes over while it's on.

### Fixed

- Captions always on now show text in a YouTube tab that hadn't started playing yet, such as a video opened in a new tab or a tab you switch back to. Before, the captions button read on but no captions appeared. Browser Buddy now waits until the video starts before turning captions on or restyling them.

## v1.3.0

Release: 2026-10-30

### Added

- Preferred resolution for every YouTube video, from 144p to 4K or Highest available. If a video doesn't offer it, the closest lower resolution plays. In the miniplayer and on low battery, Browser Buddy plays a little lower automatically. A quality you pick in YouTube's own menu holds for that video.
- Captions always on, always off, or YouTube's choice, in your languages, auto-translated when needed. A caption style built from YouTube's own options is applied on every video and restored if YouTube resets it, with four built-in looks: Classic, High contrast, Minimal and Large print, and a live preview in the popup. Captions don't blink when a video already has your style. A style you pick in YouTube's player shows in every YouTube tab (YouTube shares one style) until that video ends.
- Audio track choice: originals in your languages (English and Hindi by default) play as-is. Other videos play your first available dub, human before AI, or the original with captions in your language. My languages can be reordered with buttons, so it works from the keyboard.
- Caption presets of your own: save the current style, rename, edit or delete it. Built-in looks can be edited and reset.
- "Save as preset?": after you restyle captions in YouTube's player, the Captions screen offers to keep that look as a preset.
- Notes about the video in the active tab: a setting you changed in YouTube's player (with **Use Browser Buddy setting** to switch back), a resolution Browser Buddy lowered on its own, and settings a video can't follow.

### Changed

- Secondary and faint text has more contrast in both themes, so the search placeholder, closed-tab titles and unselected toggle labels meet WCAG AA (4.5:1). Secondary text is brighter in dark mode and darker in light mode, keeping a clear step between regular, secondary and faint text.
- The YouTube tab keeps speed on top and adds one summary row each for Resolution, Audio and Captions. Each opens its own screen with a **← YouTube** link back.
- A playback speed you pick in YouTube's own player now holds for that video; the next video uses Browser Buddy's speed again.

## v1.2.0

Release: 2026-10-29

### Added

- Light theme, with a sun and moon switch in the popup header. The choice is remembered; until one is picked, the popup follows the system light or dark setting.
- End-to-end tests for the theme switch: following the system setting, switching themes, and keeping the choice when the popup reopens.
- End-to-end tests for Hide Amazon cart, using pages captured from amazon.com, .co.uk, .de, .in and .co.jp: hiding and restoring the sidebar, a sidebar that appears after load, and the popup's "no sidebar found" check.
- End-to-end tests for Subscription Clean, using an anonymized capture of the Subscriptions feed.

### Changed

- Subscription Clean recognizes Shorts shelves by page structure, not by their "Shorts" title, so it works in any YouTube UI language.
- Closing a single duplicate no longer shows a floating message that covered the bottom of the list. The tab stays in place as a "Closed" row with its own Undo and an eight-second countdown line, then folds away. Bulk removal still uses a single message with Undo.

### Fixed

- Tabs reopened by Undo are counted again immediately, before they finish loading.
- Hide Amazon cart no longer hides the Subtotal and Proceed to checkout box on the cart page, and the popup no longer counts that box as a cart sidebar.
- Subscription Clean only hides a shelf titled exactly "Most relevant"; shelves whose titles merely contain those words stay visible.

## v1.1.0

Release: 2026-10-04

### Added

- Automated tests: Node unit tests for duplicate-tab grouping, and Playwright end-to-end tests for duplicate removal, bulk confirmation and Undo. GitHub Actions runs them on every push and pull request.

### Changed

- Redesigned the popup: monospaced Azeret Mono type (bundled locally), square panels with breadcrumb headers, a large speed readout with a scale bar, and off/on segmented switches.
- Duplicates shows a "to close" count, names the exact number on the close button, and asks for confirmation with the same count.
- Empty duplicate results offer **Search all windows**; after closing, the list says no duplicates are left while Undo is available.
- The Amazon cart note now explains that the cart will be hidden on pages that show one.

## v1.0.3

Release: 2026-08-30

### Fixed

- Exclude YouTube Music from the content script so Browser Buddy never changes its playback speed.

## v1.0.2

Release: 2026-08-30

### Added

- Hide Amazon cart toggle in Tabs. It is off by default, applies immediately to open Amazon tabs, and warns in the popup when no supported cart sidebar is found.

### Changed

- Remove Amazon's docked-panel right padding and hide its cart arrow to keep the page layout clean.

## v1.0.0

Release: 2026-08-12

### Added

- Toolbar popup with YouTube and Tabs areas.
- YouTube playback-speed controls and presets.
- Global Tutorial Mode for automatically pausing and resuming YouTube videos on focus changes. The control is available from any tab and applies only to YouTube video pages.
- Global Subscription Clean for hiding Shorts and "Most relevant" content on the YouTube Subscriptions feed. The control is available from any tab and applies only to the Subscriptions feed.
- A Tabs tools landing page and dedicated Remove Duplicates workflow.
- Duplicate detection with current-window and all-windows scope.
- Search by tab title or URL, clickable tab titles, individual removal, protected pinned tabs, bulk confirmation, and Undo.
- Amber warnings for query-string URL variants that are intentionally not merged.
- Hidden confirmation and Undo UI states, preventing them from appearing when the popup opens.
