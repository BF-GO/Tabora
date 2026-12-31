# Tabora

[Русский](README.md) · English

Tabora replaces the new tab page in Chrome, Edge, Brave and Firefox. Organise links into groups, keep work and personal sites in separate sections and pin the ones you use most. You can search your saved links offline.

Tabora opens in Russian the first time you use it. Click the sliders icon in the top right (**Настройки**). Under **Внешний вид** → **Язык**, choose **English** and click **Сохранить**. Finnish is also available as **Suomi**.

## Download Tabora

- [Chrome, Edge and Brave (ZIP)](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-chrome.zip)
- [Firefox 140 or later (ZIP for temporary installation)](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-firefox.zip)

Extract the ZIP to a folder you can leave in place, then [install the extension](docs/user-guide.en.md#installation). If you already use Tabora, [update it in the same folder](docs/user-guide.en.md#updating-tabora).

On an empty new tab, you can start with 12 sites. To share the set, download a JSON file with the names in your preferred language.

[English](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-starter-en.json) · [Suomi](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-starter-fi.json) · [Русский](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-starter-ru.json)

[All releases](https://github.com/BF-GO/Tabora/releases) · [Backups](docs/user-guide.en.md#backups) · [Sync](docs/user-guide.en.md#sync)

## Build the extension

Tabora uses TypeScript, React and WXT. Install Node.js 26 with npm.

If your browser already loads Tabora from this folder, **back up your links before rebuilding**. Open **Settings** → **Data** → **Download JSON** and save the file outside the project folder.

For Chrome, Edge or Brave, run these commands from the project root. For Firefox, use `npm run firefox` in place of `npm run build`.

```sh
npm ci
npm run build
```

For a first install in Chrome, open `chrome://extensions`, turn on **Developer mode** and click **Load unpacked**. Select `.output/chrome-mv3`. If you already use Tabora, [update the existing installation](docs/user-guide.en.md#updating-tabora).

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts WXT in development mode |
| `npm run build` | Builds the Chrome, Edge and Brave extension in `.output/chrome-mv3` |
| `npm run firefox` | Builds the [Firefox extension](docs/user-guide.en.md#firefox) in `.output/firefox-mv3` |
| `npm run package` | Creates ZIP archives and starter JSON files in `.output` |

## Publish a release

[GitHub Actions](.github/workflows/build.yml) checks types, runs the unit tests and builds both ZIP files on pushes to `main` and on pull requests. You can download test builds from the [workflow runs](https://github.com/BF-GO/Tabora/actions/workflows/build.yml) for seven days.

Update the version in `package.json` and `package-lock.json`. Once the commit is on `main` and the checks pass, tag that commit as `vX.Y.Z` and push the tag to GitHub. The number after `v` must match the package version. GitHub Actions runs the checks again and publishes both ZIP files and the starter sets on the [releases page](https://github.com/BF-GO/Tabora/releases).

## Where to make changes

| Task | Files |
| --- | --- |
| Change the new tab page | [Page](entrypoints/newtab/App.tsx), [toolbar](entrypoints/newtab/Header.tsx), [groups and links](entrypoints/newtab/Board.tsx) |
| Change search or arrange groups into columns | [layout.ts](entrypoints/newtab/layout.ts) |
| Edit forms and settings | [Dialogs](entrypoints/newtab/dialogs/) and the [toolbar popup](entrypoints/popup/main.tsx) |
| Adjust the appearance | [Stylesheets](entrypoints/newtab/styles/), [import order](entrypoints/newtab/style.css) and [background settings](entrypoints/newtab/dialogs/WallpaperFields.tsx) |
| Update translations | [Interface text](lib/i18n/) and [extension descriptions](public/_locales/) |
| Update starter groups or site icons | [Starter set](lib/starter.json), [extended set](lib/sample.json), [site catalogue](lib/sites.json) and [SVG files](public/sites/) |
| Change permissions | [Manifest](wxt.config.ts), [tab and history access](entrypoints/newtab/Permissions.tsx) and [icon sources](entrypoints/newtab/Favicon.tsx) |

## How Tabora saves a link

1. The [form handler](entrypoints/newtab/dialogs/edit.ts) checks the URL and looks for duplicates in the selected group.
2. [store.ts](lib/store.ts) writes the library to IndexedDB. Other Tabora tabs pick up the change through [useLibrary](entrypoints/newtab/useLibrary.ts).
3. The [background script](entrypoints/background.ts) compares the library with the copy in `storage.sync`. [model.ts](lib/model.ts) merges changes from different devices. [codec.ts](lib/codec.ts) encodes and compresses the data.

In JSON backups, `n` holds the link name and `u` holds the URL. Keeping these field names lets Tabora read older backups.

Tabora stores the background separately. [lib/wallpaper.ts](lib/wallpaper.ts) compresses a photo once when you choose it. Each [new tab](entrypoints/newtab/wallpaper.ts) uses the saved copy.

## Run the tests

Run the type check and unit tests from the project root.

```sh
npm run check
npm test
```

The browser tests use temporary profiles by default. You'll need a Chromium build that can load unpacked extensions. Run `npx playwright-core install chromium` or set `CHROME_BIN` to the path of a compatible browser executable.

To test an upgrade, point `OLD_BUILD` at the folder containing the unpacked previous Chrome build before running `npm run profiles`. The test checks that the links and extension ID survive the upgrade.

```sh
npm run build
npm run e2e
npm run profiles
node tests/tabs.mjs
node tests/visits.mjs
node tests/favicon.mjs
node tests/languages.mjs
node tests/wallpaper.mjs
```

## Update the icon catalogue

Run `node scripts/generate-brands.mjs` with an internet connection and `tar` installed. See [icon sources and licences](public/licenses.txt).
