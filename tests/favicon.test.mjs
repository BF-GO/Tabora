import { test } from "node:test";
import assert from "node:assert/strict";
import { faviconUrl, readIcon, thumbnail } from "../lib/favicon.ts";

test("only origin and fixed path reach HTTPS icon source", () => {
  assert.equal(
    faviconUrl("https://site.dev:443/private?q=secret#token"),
    "https://site.dev/favicon.ico",
  );
  for (const host of [
    "localhost",
    "localhost.",
    "server",
    "office.lan",
    "x.local",
    "127.1",
    "[::1]",
    "192.168.11.1",
    "0x7f000001",
    "x.localhost",
    "home.arpa",
    "user:pass@site.dev",
    "site.dev:8443",
    "test.invalid",
    "host.internal",
  ])
    assert.equal(faviconUrl("https://" + host + "/"), undefined, host);
  assert.equal(faviconUrl("http://site.dev"), undefined);
});

test("icon size limit applies without a reliable Content-Length", async () => {
  const data = new Uint8Array(256 * 1024);
  assert.equal((await readIcon(new Response(data))).size, data.length);
  await assert.rejects(readIcon(new Response("x", { status: 404 })));
  await assert.rejects(
    readIcon(
      new Response(new Blob([data, "x"]), {
        headers: { "content-length": "2" },
      }),
    ),
  );
});

test("uploads reject markup and oversized files before rendering", async () => {
  await assert.rejects(
    thumbnail(new Blob(["<svg />"], { type: "image/png" }), true),
    /PNG/,
  );
  await assert.rejects(
    thumbnail(new Blob([new Uint8Array(2097153)]), true),
    /2 МБ/,
  );
});
