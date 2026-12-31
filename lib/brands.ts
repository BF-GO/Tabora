import sites from "./sites.json" with { type: "json" };

// Имя файла значка берём только из каталога, иначе оно зависело бы от адреса закладки.
export const brands: { key: string; name: string }[] = [];
const hosts = new Map<string, { key?: string; paths: Map<string, string> }>();
const names = new Map<string, string>();
const normalized = (name: string) =>
  name
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "");

for (const [key, [name, ...addresses]] of Object.entries(sites)) {
  if (!name || !/^[a-z0-9-]+$/.test(key)) continue;
  brands.push({ key, name });
  names.set(normalized(name), key);
  for (const label of name.split(" / ")) names.set(normalized(label), key);
  for (const address of addresses) {
    const [host, ...segments] = address.split("/");
    if (!host) continue;
    const entry = hosts.get(host) ?? { paths: new Map<string, string>() };
    if (segments.length) entry.paths.set(segments.join("/"), key);
    else entry.key = key;
    hosts.set(host, entry);
  }
}

const aliases: Record<string, string[]> = {
  "openai-icon": ["чатгпт", "чат gpt", "ChatGPT Plus", "ChatGPT Pro"],
  "claude-icon": ["Claude AI"],
  "google-gemini-icon": ["Gemini"],
  "logo-github-copilot": ["GitHub Copilot Chat"],
  "logo-mistral-ai-icon": ["Mistral", "Le Chat"],
  "logo-linux-tux": ["Linux KVM"],
  "logo-postgresql": ["Postgres"],
  "logo-nodejs-icon": ["nodejs"],
  "logo-microsoft-teams": ["MS Teams"],
  "logo-microsoft-icon": ["Outlook"],
  "logo-google-icon": ["Гугл"],
  "google-drive-2020": ["Гугл Диск", "Google Диск"],
  "google-calendar-2020": ["Google Календарь"],
  googledocs: ["Google Документы", "Гугл Документы"],
  googlesheets: ["Google Таблицы", "Гугл Таблицы"],
  "youtube-icon": ["Ютуб", "Ютюб"],
  "discord-icon": ["Дискорд"],
  telegram: ["Телеграм", "Телеграмм"],
  steam: ["Стим"],
  "si-vk": ["ВК", "ВКонтакте"],
  "si-wikipedia": ["Википедия"],
  "chart-no-axes-columnffc04b": ["Loki"],
  kubernetes: ["K8s"],
  mdnwebdocs: ["MDN"],
  nextdotjs: ["NextJS"],
  proxmox: ["Proxmox VE", "PVE"],
  "tailwindcss-icon": ["Tailwind"],
};
for (const [key, labels] of Object.entries(aliases))
  if (Object.hasOwn(sites, key))
    for (const label of labels) names.set(normalized(label), key);

// Эти сервисы часто размещают на своих доменах. Остальным нужно точное совпадение.
const selfHosted = new Set([
  "argocd",
  "authentik",
  "bitwarden",
  "confluence",
  "gitea",
  "gitlab",
  "grafana",
  "homeassistant",
  "immich",
  "jellyfin",
  "jenkins",
  "jira",
  "keycloak",
  "kibana",
  "mongodb",
  "nextcloud",
  "ollama",
  "opnsense",
  "pihole",
  "portainer",
  "prometheus",
  "proxmox",
  "pterodactyl",
  "rancher",
  "sentry",
  "synology",
  "traefik",
  "truenas",
  "uptimekuma",
  "youtrack",
  "zabbix",
]);

export function brandFor(name: string, url: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  if (!/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password)
    return;
  const host = parsed.hostname.replace(/\.$/, "");
  // Сначала проверяем самое точное имя хоста, затем самый длинный подходящий путь.
  for (
    let suffix = host;
    suffix.includes(".");
    suffix = suffix.slice(suffix.indexOf(".") + 1)
  ) {
    const entry = hosts.get(suffix);
    if (!entry) continue;
    if (entry.paths.size) {
      const path = parsed.pathname.slice(1);
      let match = "";
      for (const prefix of entry.paths.keys())
        if (
          prefix.length > match.length &&
          (path === prefix || path.startsWith(prefix + "/"))
        )
          match = prefix;
      if (match) return entry.paths.get(match);
    }
    if (entry.key) return entry.key;
  }

  const [first, second, third] = host.split(".");
  if (first && (!second || third)) {
    const label = normalized(first);
    if (selfHosted.has(label)) return names.get(label);
  }
  const exact = normalized(name);
  if (exact.length >= 2 && names.has(exact)) return names.get(exact);
  for (const part of name.split(/\s+[—–|·:-]\s+/)) {
    const label = normalized(part);
    if (selfHosted.has(label)) return names.get(label);
  }
}

const mono = new Set([
  "github-icon",
  "openai-icon",
  "nextdotjs",
  "vercel-icon",
  "unsplash",
  "mdnwebdocs",
  "linear-icon",
  "codepen-icon",
  "steam",
  "deepl",
  "sentry-icon",
  "logo-anthropic-icon",
  "logo-auth0-icon",
  "logo-cursor-icon",
  "logo-github-copilot",
  "logo-google-aistudio",
  "logo-grok-icon",
  "logo-influxdb-icon",
  "logo-instagram-icon",
  "logo-wordpress-icon",
  "logo-zed-icon",
  "si-apple",
  "si-codesandbox",
  "si-epicgames",
  "si-keycloak",
  "si-matrix",
  "si-medium",
  "si-netlify",
  "si-ollama",
  "si-patreon",
  "si-railway",
  "si-render",
  "si-roblox",
  "si-tailscale",
  "si-threads",
  "si-v0",
  "si-wikipedia",
  "si-x",
]);
const bright = new Set([
  "bhs",
  "twitch",
  "googlesheets",
  "portainer",
  "datadog-icon",
  "zoom-icon",
  "discourse-icon",
  "logo-mariadb-icon",
  "logo-mysql-icon",
  "logo-paypal",
  "logo-qwen-icon",
  "logo-terraform-icon",
  "si-helm",
  "si-googlenews",
  "si-pihole",
  "si-pterodactyl",
  "si-wireguard",
]);

export function brandClass(key: string): "light" | "bright" | "" {
  return mono.has(key) ? "light" : bright.has(key) ? "bright" : "";
}
