# PHOTOBOOTH.EXE

A Y2K-style online photobooth that runs entirely in the browser. Take a strip of photos with your webcam, pick your favourites, add a filter and frame, then decorate with stickers and text and save the result as a PNG.

**Live demo:** _add your link here_

![screenshot](docs/screenshot.png)
<!-- Add 2-3 screenshots or a short GIF to a /docs folder and link them here. -->

## Features

- **Home screen:** two big choices, take photos or design a frame, with a Y2K desktop look (shortcut icons, marquee, taskbar)
- **Frame designer:** make your own strip frame (11 patterns, colours, photo borders, rounded corners, film holes, 8 vector stickers you can drag, text in 4 fonts). A design is saved on the device as a tiny recipe, so it works for both the 4 and 6 cut strips, and appears first in the Editor's frame list
- **Guided flow:** home → intro → layout → camera → photo picker → editor → decorate
- **Layouts:** 4-cut strip, 6-cut strip and meme mode
- **Camera:** webcam capture with countdown timer (off / 1 / 5 / 10 s), retake, 8-shot sessions and selectable page background
- **Hand shutter:** hold an open palm up to the camera to start the session hands-free (opt-in, 3 second get-ready)
- **CAM LAB:** optional effects drawn live on the camera feed
  - neon drawing with your index finger, using hand tracking
  - fog art and fog reveal that you wipe away with your hand
- **Photo picker:** choose and order the shots that go on the strip
- **Editor:** 10 colour filters including retro film and light leaks (rendered on a canvas), optional date stamp, flip photos, and 15+ photo-strip frames (PNG files plus 10 drawn in the browser, plus your own)
- **Decorate:** drag, resize and rotate stickers; add text in 4 fonts and 5 colours; double-click any text to edit it in place; undo / redo; a big round SAVE button to export as PNG
- **My strips:** every saved strip is also kept in a gallery on the device (IndexedDB), where it can be downloaded or deleted. Nothing is uploaded.
- **Installable and offline:** a web app manifest and service worker let visitors add it to their home screen and open it offline after the first visit
- **Feedback form:** anonymous in-app form (rating, what they liked, comments) sent to a form service
- **Responsive:** works from large desktop screens down to phone width

## Tech stack

| Area | Tools |
|---|---|
| UI | React, TypeScript |
| Build | Vite |
| Hand tracking | MediaPipe Tasks Vision (HandLandmarker) |
| Image export | html-to-image |
| Storage | IndexedDB (gallery), service worker + Cache API (offline) |
| Styling | Plain CSS with a shared palette, styled-components for the toggle |
| Hosting | Cloudflare |

## How it works

- **Camera and effects:** the webcam stream is drawn to a canvas each frame. The fog and neon layers are separate canvases composited on top, so the live preview and the saved photo can match.
- **Hand tracking:** MediaPipe's HandLandmarker runs in the browser. A small gesture tracker treats one pose (index finger out, other fingers folded) as "draw". Landmark positions are smoothed with a stabiliser to stop the line from jittering.
- **Filters:** applied per pixel on a canvas, not with CSS, so they are baked into the exported image. The pipeline (colour grade, bloom, lens fringing, vignette, light leak, grain) is a pure function over RGBA data, and every look is just a set of numbers in `filters/presets.ts`.
- **Hand shutter:** an open palm is detected from the MediaPipe landmarks (all five fingers extended, thumb away from the palm). It must be held for about 1.1 seconds, and a short drop-out does not reset the hold. After it fires, the palm has to leave the picture before it can fire again, so it cannot trigger by accident.
- **Offline:** the service worker serves pages network-first (so a new deploy shows up) and everything else stale-while-revalidate. The MediaPipe files are cached the first time they are used.
- **Decorate editor:** every sticker and text item is stored as fractions of the picture (centre, width, rotation), so the layout stays correct at any screen size. Text is rendered to a canvas image with the chosen font and colour. Edits are tracked in a history stack, so undo and redo work for drags, edits and deletes.
- **Privacy:** photos are processed in the browser only. Nothing is uploaded to a server.

## Getting started

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/Samanthaaaa0/online-photobooth.git
cd online-photobooth
npm install
npm run dev
```

Open the local address Vite prints. Allow camera access when asked. Browsers only allow the camera on `localhost` or `https`.

```bash
npm run build     # production build in dist/
npm run preview   # preview the production build
```

## Feedback form setup (optional)

The feedback button only appears when a form endpoint is configured, so the site never shows a button that does nothing.

1. Create a form at a form service such as [Formspree](https://formspree.io) or [Web3Forms](https://web3forms.com) and copy its URL.
2. Locally, create `.env.local` in the project root: `VITE_FEEDBACK_URL=your-form-url` (and `VITE_FEEDBACK_KEY=...` if the service needs an access key).
3. On the host, add the same names as build variables and redeploy.

## Project structure

```
src/
  pages/        one file per screen (CameraPage, PhotoSelection, Editor, Deco, ...)
  pages/fogEngine.ts, handGestures.ts   CAM LAB effects and gesture detection
  utils/        session state, filters, frames, frame generator (frameGen), my frames (customFrames), sticker shapes, fonts, hand tracker, gallery storage
  components/   shared pieces (toggle switch, feedback form, RetroDecor)
  retro.css     the Y2K pass: bigger buttons, round SAVE button (loaded last)
  pwa.ts        manifest links, service worker registration, install button
public/         manifest.webmanifest, sw.js (service worker) and app icons
  assets/       frames, stickers, fonts, backgrounds
tools/          Python helper scripts for cutting stickers and making frames (not part of the site)
```

## Deployment

Deployed on Cloudflare. Build command: `npm run build`, output folder: `dist`.

## Credits and licences

- Fonts: TikTok Sans, Ammonite, Experimental BM, Gondens (check each font's licence before commercial use; the Gondens DEMO is personal use only).
- Hand tracking by [MediaPipe](https://ai.google.dev/edge/mediapipe) (Apache 2.0).
- Sticker and frame artwork: _list your sources here_.

## Author

Samantha: _add your portfolio / LinkedIn link_