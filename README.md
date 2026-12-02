# PitaXDM

Multi-threaded desktop download manager for Windows built with Electron, React, and TypeScript, bundled with a Chrome extension for browser download capture.

## Features

- Multi-connection HTTP/HTTPS downloads with dynamic segment splitting and Keep-Alive socket reuse
- Rate limiter and queue concurrency controls
- Floating download prompt, per-connection progress window, and completion dialog
- Light and dark monochrome UI with English and Persian translations
- Chrome extension (`chrome-extension/`) for intercepting downloads, right-click links, and embedded media

## Getting Started

```bash
npm install
npm run dev
```

### Typecheck and Build

```bash
npm run typecheck
npm run build
npm run package
```

Output installers and unpacked binaries are written to `dist/`.

## Browser Extension Setup

1. Open `chrome://extensions/` in Chrome, Edge, or Brave.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the `chrome-extension` folder (or extract `pitaxdm-chrome-extension-v1.1.0.zip` from Releases).

## License

MIT
