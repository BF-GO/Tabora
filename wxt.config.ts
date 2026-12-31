import { defineConfig } from "wxt";
import { key } from "./lib/key.json";
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: "Tabora",
    default_locale: "ru",
    description: "__MSG_description__",
    icons: {
      16: "icons/16.png",
      32: "icons/32.png",
      48: "icons/48.png",
      128: "icons/128.png",
    },
    permissions: ["storage", "activeTab"],
    optional_permissions: [
      "bookmarks",
      "history",
      "tabs",
      ...(browser === "firefox" ? [] : ["favicon" as const]),
    ],
    optional_host_permissions: ["https://*/*"],

    ...(browser === "firefox"
      ? {
          browser_specific_settings: {
            gecko: {
              id: "links-dashboard@links.local",
              strict_min_version: "140.0",
              data_collection_permissions: {
                required: ["none"],
              },
            },
          },
        }
      : { key }),
  }),
  zip: { excludeSources: ["**/.env*", "**/tests/**"] },
});
