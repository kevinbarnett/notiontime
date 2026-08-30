# Notiontime

[![CI](https://github.com/kevinbarnett/notiontime/actions/workflows/ci.yml/badge.svg)](https://github.com/kevinbarnett/notiontime/actions/workflows/ci.yml)

A Chrome extension that shows when a Notion page was last edited and when it was created, directly below the page header.

No API keys, no personal access tokens, no configuration.
The extension runs as a content script on the Notion app and calls Notion's own internal API with your existing login session.

## What it looks like

A single muted line below the page title, styled like Notion's own secondary text:

> Edited 3 minutes ago · Created Jun 7, 2020

Hovering the line shows a tooltip with the exact timestamps and who made each change, for example "Edited by Kevin Barnett at 20:01 on Sunday, 30 August 2026".
When a name is not available (for example an integration or an unreadable user), that line simply omits the "by" part.
The line appears on normal pages, database rows opened as full pages, and side or center peek views.
It updates automatically about once a minute while the tab is visible and focused.

## Install (unpacked)

1. Run `npm install` and `npm run build`.
2. Open `chrome://extensions` in Chrome.
3. Enable "Developer mode" (top right).
4. Click "Load unpacked" and select the `dist/` directory.
5. Open any page in the Notion app (`app.notion.com`).

## How it works

Notion does not offer this information through any public, keyless API.
Instead, the content script POSTs to Notion's internal `/api/v3/syncRecordValuesMain` endpoint on the same origin, with `credentials: 'include'`.
Your existing session cookie authenticates the request, so no secret ever touches the extension.

The badge itself is a CSS `::before` pseudo-element on Notion's page content container, driven by a custom property that the script sets inline.
Notion's editor aggressively removes foreign DOM nodes from its editable region, but pseudo-elements are not DOM nodes, so the badge survives.
An invisible overlay strip provides the hover tooltip from outside the editable region.

The extension requests zero permissions and zero host permissions.
It only declares content scripts for the Notion app origins, so Chrome shows no permission warning at install time.

## Design principles

- **Fail silent.** This extension depends on Notion internals (an undocumented endpoint and a handful of CSS class names). If any of them change, the badge simply does not appear. It never breaks the Notion page, never logs errors, and never shows wrong data.
- **Zero footprint.** No background worker, no storage, no external requests, no analytics. All data stays between your browser and Notion's own servers.
- **Native look.** Font, size, color, and alignment match Notion's secondary text in both light and dark themes, including full width and small text page settings.

## Known limitations

- **Multi-account sessions.** If you are logged into several Notion accounts in one browser profile, pages belonging to a non-default account may fail to resolve. The badge hides itself on those pages.
- **Public pages.** Published `notion.site` pages are out of scope; the extension only runs in the logged-in app.
- **Notion internals.** The endpoint and DOM structure are unversioned. A Notion release can hide the badge until this extension is updated. That is the intended failure mode.

## Development

- `npm run build` bundles TypeScript with esbuild into `dist/`.
- `npm run watch` rebuilds on change.
- `npm test` runs the unit tests with `node --test` (Node 24 runs TypeScript natively; no test framework dependency).
- `npm run typecheck` runs the TypeScript compiler without emitting.
- `npm run package` builds and zips `dist/` into `notiontime.zip` for a Chrome Web Store upload.

Debug logging is off by default.
Enable it for one Notion tab by running `localStorage.notiontime_debug = '1'` in the console and reloading.

## License

MIT. See [LICENSE](LICENSE).
