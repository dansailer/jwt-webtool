import fs from "fs";
import { describe, expect, it } from "vitest";
import { isRemoteUrl, scanText } from "../scripts/check-no-remote.mjs";

describe("isRemoteUrl", () => {
  it("treats same-origin and navigation-safe values as local", () => {
    expect(isRemoteUrl("/js/main.js")).toBe(false);
    expect(isRemoteUrl("assets/json-web-tokens.webp")).toBe(false);
    expect(isRemoteUrl("#jwt-poster")).toBe(false);
    expect(isRemoteUrl("data:image/svg+xml,abc")).toBe(false);
    expect(isRemoteUrl("http://www.w3.org/2000/svg")).toBe(false);
  });

  it("treats other origins as remote", () => {
    expect(isRemoteUrl("https://www.googletagmanager.com/gtm.js")).toBe(true);
    expect(isRemoteUrl("//cdn.example.com/app.js")).toBe(true);
  });
});

describe("scanText", () => {
  it("allows clicked links, local assets, namespaces, and license comments", () => {
    const html = [
      "<a href='https://tools.ietf.org/html/rfc7519'>RFC</a>",
      "<script src='/js/main.js'></script>",
      "<img src='assets/json-web-tokens.webp'>",
      "<link rel='icon' href='favicon.svg'>",
      "<svg xmlns='http://www.w3.org/2000/svg'></svg>",
    ].join("");
    expect(scanText("page.html", html)).toEqual([]);
    expect(scanText("app.js", "// https://www.apache.org/licenses/LICENSE-2.0\n")).toEqual([]);
  });

  it("rejects analytics, tag managers, and remote downloads", () => {
    const cases = [
      ["page.html", "<script src='https://www.googletagmanager.com/gtag/js?id=G-ABCDEFGH12'></script>", "script src"],
      ["page.html", "<script>gtag('config', 'UA-12345678-1');</script>", "gtag"],
      ["page.html", "<img src='https://securityzines.com/img/recents/jwt-1600.webp'>", "img src"],
      ["page.html", "<link rel='preconnect' href='https://www.google-analytics.com'>", "link preconnect"],
      ["page.html", "<a ping='https://example.com/collect' href='/stay'>x</a>", "ping"],
      ["app.css", "@font-face { src: url(https://fonts.gstatic.com/s/x.woff2); }", "css url"],
      ["app.js", "fetch('https://example.com/collect')", "fetch"],
      ["app.js", "navigator.sendBeacon('https://example.com/b')", "sendBeacon"],
      ["index.html", "<meta http-equiv='Content-Security-Policy' content=\"default-src 'self' https://cdn.example.com\">", "CSP default-src"],
    ];
    for (const [file, text, rule] of cases) {
      const findings = scanText(file, text);
      expect(findings.some((finding) => finding.rule === rule), text).toBe(true);
    }
  });

  it("requires a Content-Security-Policy on index.html", () => {
    const findings = scanText("index.html", "<html></html>");
    expect(findings.some((finding) => finding.rule === "CSP")).toBe(true);
  });

  it("accepts the page shipped in this repo", () => {
    const html = fs.readFileSync("src/index.html", "utf8");
    expect(scanText("src/index.html", html)).toEqual([]);
    expect(html).toContain("connect-src 'none'");
  });
});
