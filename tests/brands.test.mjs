import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { brandClass, brandFor, brands } from "../lib/brands.ts";
import sites from "../lib/sites.json" with { type: "json" };
import sample from "../lib/sample.json" with { type: "json" };

test("every picker entry has a local, self-contained SVG and a unique route", () => {
  const routes = new Set();
  assert.equal(brands.length, Object.keys(sites).length);
  for (const { key, name } of brands) {
    assert.match(key, /^[a-z0-9-]+$/);
    assert.equal(brandFor(name, "https://example.test/"), key, name);
    const file = new URL("../public/sites/" + key + ".svg", import.meta.url);
    const svg = readFileSync(file, "utf8");
    assert.match(svg, /^<svg\b[^>]*viewBox="0 0 [0-9.]+ [0-9.]+"/, key);
    assert.doesNotMatch(
      svg,
      /<(?:script|foreignObject|image)\b|\bon\w+\s*=|href="(?!#)|url\((?!#)/i,
      key,
    );
    for (const route of sites[key].slice(1)) {
      assert(!routes.has(route), route);
      routes.add(route);
      assert.equal(brandFor("", "https://" + route), key, route);
    }
  }
});

test("all built-in sites resolve even if the user renames them", () => {
  for (const { links } of sample)
    for (const { u } of links) assert.ok(brandFor("", u), u);
  for (const host of [
    "docs.gitlab.com",
    "docs.github.com",
    "developers.cloudflare.com",
    "linux-kvm.org",
    "help.figma.com",
    "docs.docker.com",
    "wxt.dev",
  ])
    assert.ok(brandFor("", "https://" + host), host);
});

test("ChatGPT aliases and old conversations use the same theme-aware icon", () => {
  for (const u of [
    "https://chatgpt.com/c/abc",
    "https://chat.openai.com/chat",
    "https://www.chatgpt.com./?q=test",
    "https://platform.openai.com/",
  ])
    assert.equal(brandFor("Other", u), "openai-icon");
  assert.equal(brandClass("openai-icon"), "light");
  assert.equal(brandClass("youtube-icon"), "");
});

test("specific hosts and path segments take priority over titles and parent domains", () => {
  const examples = {
    "docs.google.com/spreadsheets/d/example/edit": "googlesheets",
    "docs.google.com/spreadsheets-old": "googledocs",
    "docs.google.com/forms/d/x": "si-googleforms",
    "docs.google.com/presentation/d/x": "si-googleslides",
    "music.youtube.com/watch?v=abc": "si-youtubemusic",
    "www.grafana.com/oss/loki": "chart-no-axes-columnffc04b",
    "grafana.com/?q=/oss/loki/": "grafana",
    "example.atlassian.net/wiki/spaces": "logo-confluence",
    "example.atlassian.net/browse": "jira",
    "docs.github.com": "github-icon",
  };
  for (const [address, key] of Object.entries(examples))
    assert.equal(brandFor("ChatGPT", "https://" + address), key, address);
});

test("recognize exact localized names and distinctive self-hosted services", () => {
  const internal = "http://192.168.10.1:8080";
  assert.equal(brandFor("  Чат GPT  ", internal), "openai-icon");
  assert.equal(brandFor("Google Таблицы", internal), "googlesheets");
  assert.equal(brandFor("Work — Grafana", internal), "grafana");
  assert.equal(brandFor("Work", "https://gitlab.example.test"), "gitlab-icon");
  assert.equal(brandFor("Work", "http://uptime-kuma:3001"), "si-uptimekuma");
  assert.equal(brandFor("How to use Grafana", internal), undefined);
  assert.equal(brandFor("X", internal), undefined);
});

test("unrelated links, lookalike domains and unsafe URL schemes are not brands", () => {
  for (const u of [
    "https://chatgpt.com.example.org",
    "https://notchatgpt.com",
    "https://example.org/?q=grafana.com/oss/loki/",
    "https://github.com@other.test",
    "https://example.org/#chatgpt.com",
    "https://constructor",
    "https://toString",
    "file:///tmp",
    "not a URL",
  ])
    assert.equal(brandFor("../icons", u), undefined, u);
  assert.equal(brandFor("ChatGPT", "javascript:void(0)"), undefined);
});
