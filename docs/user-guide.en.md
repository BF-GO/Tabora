# Using Tabora

[Русский](user-guide.md) · English

If Tabora opens in Russian, click the sliders icon in the top right (**Настройки**). Under **Внешний вид** → **Язык**, choose **English** and click **Сохранить**.

To save your first site, choose **Add** → **Link**. Enter a name and URL, then pick a group or name your first one. Click **Save**.

[Installation](#installation) · [Updating Tabora](#updating-tabora) · [Search and shortcuts](#search-and-shortcuts) · [Backups](#backups) · [Sync](#sync)

## Installation

Download the ZIP for [Chrome, Edge and Brave](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-chrome.zip) or [Firefox](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-firefox.zip). Extract it to a folder you can leave in place. You should see `manifest.json` in that folder.

GitHub's **Source code** archives contain the project files. Use the browser downloads above or [build the extension from source](../README.en.md#build-the-extension).

### Chrome, Edge and Brave

1. Open `chrome://extensions`, `edge://extensions` or `brave://extensions`.
2. Turn on **Developer mode** and click **Load unpacked**.
3. Select the folder that contains `manifest.json`. If you built Tabora from source, select `.output/chrome-mv3`.
4. Open a new tab. If your browser asks, allow Tabora to replace the new tab page.

Keep the folder where it is. Your browser loads Tabora from it.

### Firefox

To try Tabora in Firefox 140 or later, open `about:debugging#/runtime/this-firefox`. Click **Load Temporary Add-on** and select `manifest.json` in `.output/firefox-mv3` or in the folder you extracted from the Firefox ZIP file.

[Back up your links](#backups) before restarting Firefox. A temporary installation lasts until the browser restarts. A permanent installation in the standard release of Firefox requires Mozilla's signature.

## Updating Tabora

Keep the extension installed. Removing it can erase your local data.

1. In Tabora, open **Settings** → **Data** → **Download JSON**. Save the backup outside the extension folder.
2. [Download the new ZIP](#installation) and extract it to the same folder, replacing the existing files. If you build Tabora from source, run the build again instead. In either case, check that `manifest.json` is still in the same place.
3. In Chrome, open `chrome://extensions` and click the reload icon on the Tabora card.
4. Open a new tab and check your links. If they're all there, keep the backup for later. Importing it now would duplicate your groups.

If you're upgrading from the earlier extension called “Ссылки”, keep its original folder. Tabora uses the same extension ID and database. Update all your devices to version 0.3.0 or later before creating sections, choosing icons manually or changing the default for opening links in new tabs. Version 0.2.2 can't read the newer sync format.

## Add sites

- To save the page you're viewing, click the Tabora icon in your browser toolbar. Check the name and URL, choose a group and click **Save link**.
- To copy browser bookmarks, choose **Add** → **Import bookmarks** and grant access. Select the folders you want and click **Add**. Each folder with HTTP or HTTPS links becomes a separate group, including nested folders. Your browser bookmarks stay where they are.
- On an empty new tab, choose **Starter set · 12 sites** or **Extended set · 80 sites**. Select the groups you want and click **Add**. Both sets are also available under **Settings** → **Data** → **Starter groups**.

The starter set has four groups of three sites each. Gmail, Google Drive, Telegram and YouTube are pinned. To share the set, send the [starter JSON file](https://github.com/BF-GO/Tabora/releases/latest/download/tabora-starter-en.json). It contains only public links. To import it, choose **Add** → **Import JSON**, open the file, select the groups and click **Add**. Importing the same set twice creates duplicates.

## Search and shortcuts

Search matches link names, URLs and group names in the current section. Choose **All sites** to search across sections.

| Action | Shortcut |
| --- | --- |
| Focus the search box | Press `/` when the page has focus |
| Open the first result | `Enter` |
| Open the first result in a background tab | `Ctrl` + `Enter` or `⌘` + `Enter` on Mac |
| Open a link in a new tab | Middle-click or hold `Ctrl` (`⌘` on Mac) while clicking |
| Edit a link | Right-click or hold `Alt` while clicking |
| Close a dialog, clear the search or leave edit mode | `Esc` |

## Sections, groups and pinned sites

Choose **Add** → **Section** or **Add** → **Group**. To rename a section, select it and click the pencil next to its name. You can rename the built-in **Work** and **Personal** sections, but you can't delete them. When you delete a section you created, choose where to move its groups.

Hover over a group heading and click the list or grid icon to change how the links appear. Click the three dots to change the group's name, icon or icon colour, move the group to another section or open all its links. In a two-column layout you can also choose which side the group appears on.

Drag links to reorder them or move them between groups. If you delete a link or group, you have 12 seconds to click **Undo**.

To pin a site above the groups, right-click its link, select **Pin to top** and click **Save**. Select **Show name when pinned** if you want a label under the icon. The bar shows pins for the current section. To hide it, turn off **Show pinned sites** under **Settings** → **Appearance** and save.

If you have a group called “Быстрый доступ” from an older version, Tabora displays it as **Pinned**. Its links share the bar with your other pins. Duplicate URLs appear once on the bar, but you can still find every entry in search or edit mode. To unpin a link from this group, clear **Pin to top** and choose a regular group. The default destination is **My sites**.

## Language and appearance

Open **Settings** → **Appearance**. Choose a language (Русский, English or Suomi), a theme and a layout with one to four columns. You can also turn on **Compact layout**.

Click **Save**. The language changes in every open Tabora tab and in the toolbar popup for this browser profile. Names you've given to sections, groups and links stay as you entered them.

## Background

Open **Settings** → **Background**. Choose a solid colour, one of six gradients or a photo. Each gradient has a light and a dark version that follows your theme.

Click the dice button next to **Page colour** or **Group background** to try a random colour. You can also enter a hex colour code. Picking a page colour switches the page to a solid background. You can adjust the group colour and transparency over any background.

Click **Choose photo** and select a JPEG, PNG or WebP file up to 20 MB. Tabora compresses the image once and saves a copy in this profile. The first photo starts at 30% dimming. If you replace it, Tabora keeps your dimming setting. After switching to a colour or gradient, click **Use saved photo** to bring the picture back.

Changes appear as you make them. Click **Save** to apply the background to all sections or press `Esc` to cancel. To delete the saved copy and restore the default background, click **Reset background**, then **Save**. Your original file stays on your device.

## Site icons

Tabora looks up the link's URL and name in its built-in catalogue. If it can't find an icon, it shows the first letter of the name. A familiar logo doesn't verify the site's identity.

Right-click a link and open the icon menu. Search for a logo and save your choice. Select **Choose automatically** to let Tabora pick the icon again.

To use your own image for an existing link, click **Upload icon**. Choose a PNG, JPEG or WebP file up to 2 MB and 4096 pixels on its longest side. Your image replaces the catalogue icon immediately in this profile. Click **Reset** to remove it.

Two more sources are available under **Settings** → **Icons**. Both are off by default. Permission changes take effect immediately.

- Turn on **Browser icons** to use icons stored in your browser profile. This option is available in Chromium-based browsers.
- Turn on **Icons from websites** to let Tabora request `/favicon.ico` directly from an HTTPS site when other sources have no icon for it. Your browser asks for access to all HTTPS sites. The site sees the request and your IP address. Tabora sends no cookies, page path, query parameters or referrer. It doesn't follow redirects.

Tabora skips website requests in private windows. It skips URLs with IP addresses, non-standard ports or common local domain suffixes. It doesn't check which IP address a domain resolves to. The profile cache holds up to 256 results. Icons stay in the cache for seven days and failed requests for up to four hours.

## Tabs and history

Links open in the current tab by default. To change this, open **Settings** → **Links**, select **Open links in a new tab** and click **Save**.

Two other options need separate browser permissions. **Turn on** and **Turn off** take effect immediately.

**Switch to open tabs** marks open pages with a green dot. Click a link to switch to its tab. Tabora matches the full URL, including query parameters and anything after `#`. It checks the current window first, then other non-private windows in the same profile. **Open all links** skips pages that are already open. Middle-click a link to open another copy.

**Last visit** shows when you last visited a page. Hover over the link or focus it with `Tab` for 300 ms. Tabora asks the browser for the date of your last visit to that exact URL without contacting the website. Tabora doesn't store your browsing history or open tabs in the library.

## Backups

Open **Settings** → **Data** and click **Download JSON** to save your current library as `tabora-YYYY-MM-DD.json`. The file includes full URLs. Check them for personal information or access keys before sharing it.

**Download previous backup** saves the most recent local snapshot. Tabora takes a snapshot before an import or deletion, and before merging changes from another device into a non-empty library. Each snapshot replaces the previous one.

To recover groups, click **Import JSON** and choose a Tabora backup up to 15 MB. All groups are selected by default. Clear the ones you want to skip and click **Add**.

**Importing adds copies of the selected groups.** Tabora restores page settings only if the library has no groups and no custom or renamed sections.

## Sync

1. Install the same version of Tabora on both computers. In Chrome, the extension ID is `bokklccckfgijcbfhbdbplcblghgijpi`.
2. Use the same browser and sign in to the same account on both computers. Turn on extension sync in your browser settings. Different browsers have separate sync services.
3. Open a new tab on the second computer and give your links time to appear before importing a backup. To check sync, add a link on the first computer and look for it on the second.

Click the cloud icon in the top right to see how much sync storage you're using. **Check sync** compares your library with the sync data available in this browser profile. Your browser decides when to transfer changes between devices.

| Where the data lives | What's included |
| --- | --- |
| Browser sync and JSON backups | Sections, groups, links, their order, pins, catalogue icon choices, theme, columns and the option to open links in new tabs |
| This profile only | Language, background, uploaded icons, permissions and the previous snapshot |

If sync is off, your links stay on this device. If the library exceeds the 100 KB limit, sync storage keeps the last successful copy. New changes stay on this device. Shorten long URLs or remove unused links. Sync resumes automatically once the library fits.

If you add the same link independently on two devices, Tabora keeps both entries. If you edit the same entry on both, the higher revision number wins. The device ID breaks ties. If only part of the library arrives, Tabora keeps your local copy while it waits for the rest.

[Chrome extension storage documentation](https://developer.chrome.com/docs/extensions/reference/api/storage)
