<div align="center">

<img src="x-swipe/icons/icon128.png" width="88" alt="">

# ReVine for X

**A better way to watch video on X.**

A free, open-source browser extension that turns X's video viewer into a clean,
full-screen, swipeable feed — with the post and its comments right beside it.

[**Download the latest release**](https://github.com/jessedkramer/ReVine-for-X/releases/latest) ·
[Install](#install) · [How it works](#how-it-works) · [Contributing](CONTRIBUTING.md)

<a href="https://x.com/jessekramer/status/2135135377564242143"><img src="docs/trailer.jpg" alt="Watch the ReVine for X trailer" width="820"></a>

<sub>▶ [Watch the trailer on X](https://x.com/jessekramer/status/2135135377564242143) · [download it (MP4)](docs/trailer.mp4)</sub>

<img src="docs/cover.jpg" alt="ReVine for X: a full-screen video with the post and replies beside it" width="820">

</div>

## Features

- **One click.** A ReVine item in X's sidebar opens the video feed.
- **Just the video.** A calm, dark player with only a seek bar. No clutter.
- **The post beside it.** The post and its replies in a tidy side panel. Hide it for a fully clean view.
- **Swipe through videos.** Scroll or use the arrow keys to go to the next or previous video.
- **TikTok-style controls.** Click to pause, double-click to like, follow with the button under the profile photo.
- **One clean menu.** Loop, playback speed, captions, quality and download, all in one place.
- **Readable captions.** Always neatly at the bottom of the picture.
- **Picture-in-picture.** Keep watching while you browse the rest of X.

## Keyboard and mouse

| Input | Action |
| --- | --- |
| Click the video / `Space` | Pause or play |
| Double-click the video | Like |
| Scroll, `↓` / `↑` | Next / previous video |
| `Esc` or the close button | Close ReVine and go back to where you were |

## Install

ReVine is not in an extension store yet. Loading it yourself takes about a minute
and works in Chrome, Edge, Brave, Vivaldi, Opera and other Chromium browsers.

1. Download **`ReVine-for-X-<version>.zip`** from the
   [latest release](https://github.com/jessedkramer/ReVine-for-X/releases/latest) and unzip it.
   Use this release zip, not GitHub's green **Code → Download ZIP** button.
2. Open your browser's extensions page, for example `chrome://extensions`,
   `edge://extensions`, `brave://extensions` or `vivaldi://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped `ReVine-for-X-<version>` folder.
   Downloaded the whole repository instead (Code → Download ZIP, or `git clone`)? Then choose its
   **`x-swipe`** folder: that is where `manifest.json` is. Choosing the top folder gives
   "Manifest file is missing or unreadable".
5. Open [x.com](https://x.com) and click **ReVine** in the sidebar.

**Updating:** download the new release, replace the folder, and click the reload
icon on the extensions page.

Firefox is not supported yet.

## How it works

ReVine does not build its own player and does not load any videos itself. X
already has a vertical, swipeable video viewer (at `/<user>/status/<id>/mediaviewer`).
ReVine adds a way to get there and gives it a cleaner look and better controls:

1. **Sidebar item.** `content.js` adds a **ReVine** item to X's sidebar. Clicking it
   finds the first video on your timeline and opens X's video viewer on it.
2. **Styling.** `styles.css` restyles that viewer: a blurred background from the
   current video, a glass side panel for the post and replies, a TikTok-style button
   rail and one tidy menu. It only applies while the viewer is open.
3. **Controls.** `content.js` handles click-to-pause, double-click to like, scroll
   and arrow keys to move between videos, the follow button, the loop setting,
   closing back to the page you came from, and picture-in-picture.
4. **Captions.** `captions.js` runs inside the page so it can keep X's captions at
   the bottom of the picture instead of wherever X places them.

Because ReVine sits on top of X's own website, a change to X's site can break parts
of it. If that happens, please [open an issue](https://github.com/jessedkramer/ReVine-for-X/issues).

### Project layout

```
x-swipe/            the extension (load this folder in your browser)
  manifest.json     extension manifest (Manifest V3)
  content.js        sidebar item, controls, keyboard, PiP
  captions.js       caption positioning (runs in the page)
  styles.css        the ReVine look
  logo.svg          sidebar logo
  icons/            extension icons
  NOTICE.md         trademark notice
docs/               README images and the trailer
```

## Privacy

ReVine runs only on `x.com` and `twitter.com`. It collects no data, has no analytics,
asks for no special permissions and makes no network requests of its own. It stores
only two small preferences in your browser (loop on/off and panel open/closed).

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Disclaimer

ReVine for X is an independent project and is not affiliated with, endorsed by or
sponsored by X Corp. X, Vine and the Vine logo are trademarks of X Corp. See
[NOTICE.md](x-swipe/NOTICE.md).

## License

[MIT](LICENSE) © jessedkramer
