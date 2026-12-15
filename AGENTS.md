# Agent instructions

This is Dan Sailer's fork of [DinoChiesa/jwt-webtool](https://github.com/DinoChiesa/jwt-webtool).
The page decodes, verifies, and creates JWTs in the browser. People paste private keys into it.
A change that sends those keys anywhere, or that loads code this repo did not ship, is a failure.

Stay current with upstream. When upstream and these rules disagree, security wins.

## What this fork is for

Pull requests [#1](https://github.com/dansailer/jwt-webtool/pull/1) and [#2](https://github.com/dansailer/jwt-webtool/pull/2) set the aim:

- The page said pasted JWTs and keys never leave the browser. Upstream still loaded Google Analytics (`gtag`) and sent event calls. Remove every tracker. Do not put one back.
- Self-host every runtime asset. Icons, fonts, and images are files in this repo. The GitHub Pages site serves the CI build of those files.
- Strict Content-Security-Policy. No third-party script, style, font, image, frame, or connection.
- Close XSS sinks. Alerts use `textContent`. Popovers stay plain text.
- pnpm, with `ignore-scripts=true`, a lockfile, and pinned CVE fixes.
- Tests, `pnpm audit --audit-level high` on every CI run, ESLint, jactionlint on workflows, a build check that rejects analytics, tag managers, and remote downloads (`pnpm run check:remote`), and a GitHub Pages deploy of the built `dist/`.
- Dev tools come from mise (`mise.toml` and `mise.lock`): Node.js, pnpm, jactionlint, and shellcheck. Run tasks with `mise run`. pnpm in `mise.toml` matches `packageManager` in `package.json`. Dependabot (`.github/dependabot.yml`) updates the pnpm lockfile and the GitHub Actions pins. It does not update `mise.toml`. When `packageManager` changes, change the pnpm pin and run `mise lock`.
- `dist/` is not committed. CI builds it.

## Upstream

- Upstream: `https://github.com/DinoChiesa/jwt-webtool`, branch `main`.
- This fork: `https://github.com/dansailer/jwt-webtool`, branch `main`.
- Last common commit on 2026-12-16: `304006e` (`chore: rebuild dist (v1.1.6.120)`). That history includes the Vite migration, the restyle that drops Bootstrap, the first-visit key fixes, the favicon change, removal of the dead Universal Analytics tag, and the how-to notes in a `<details>` element. Upstream still commits rebuilt `dist/` files. This fork does not. CI builds `dist/`.

Before editing a behavior, check whether upstream already changed it. Bring that behavior over, then put it through the rules below.

### How to sync

1. `git remote add upstream https://github.com/DinoChiesa/jwt-webtool.git` when the remote is missing.
2. `git fetch upstream`.
3. Merge `upstream/main` with a merge commit (`git merge --no-ff upstream/main`). Do not force-push `main`.
4. Land that merge on `main` with GitHub's "Create a merge commit". A squash or a rebase drops upstream's commits from the history, and GitHub keeps reporting this fork as behind.
5. Keep this fork's CI, tests, CSP, pnpm setup, self-hosted assets, and the vendored poster.
6. Leave `dist/` gitignored. Ignore upstream commits that only refresh `dist/`.
7. If the merge brings back analytics, a tag manager, a CDN, a hosted font, or any other runtime request, delete it in that same change.
8. Run `mise run ci`. For Pages, `BASE_URL=/jwt-webtool/ mise run build:pages` and run `mise run check:remote` again.

## Security rules

These hold for every change. "Upstream does this", a demo, or localhost does not waive them.

- No Google Analytics, Google Tag Manager, `gtag`, GA4, Google Ads, DoubleClick, or any other analytics, tag manager, pixel, session recorder, error beacon, or telemetry. Do not swap one tracker for another.
- The page loads no script, stylesheet, font, image, iframe, worker, or connection from any origin except itself. That includes jsDelivr, unpkg, cdnjs, Google Fonts, Bootstrap CDN, and securityzines.com.
- Every file the page loads is committed in this repository. GitHub Pages publishes only the CI build. No hotlinking. No runtime `fetch` of a third-party URL.
- JWTs, private keys, passwords, and symmetric keys never leave the browser. Do not add a backend, a form action, `sendBeacon`, or a `connect-src` other than `'none'`.
- Do not weaken the Content-Security-Policy in `src/index.html`. Do not add `'unsafe-inline'`, `'unsafe-eval'`, or a source other than `'self'` unless the user asks and the reason is written in the change.
- Node tooling is pnpm only. Do not add `package-lock.json` or `yarn.lock`. Keep `.npmrc` at `engine-strict=true` and `ignore-scripts=true`.
- Do not commit secrets. Do not log key material.

Links the user clicks (RFCs, GitHub, the poster credit) are fine. Those are navigations, not asset loads.

## Vendored poster

`src/public/assets/json-web-tokens.webp` is the JSON Web Token poster from <https://securityzines.com/posters/json-web-tokens>.
Rohit Sehgal and Anshu (Security Zines) drew it, in collaboration with ByteByteGo.
It is not under the Apache-2.0 license of this repo. Keep the caption on the page and the note in `NOTICE`.
Vite copies files in `src/public/` into `dist/`, so the built page serves it as `assets/json-web-tokens.webp`. Do not point the `<img>` at a remote URL.

## Build

Vite builds the page. Node `22.24.0` and pnpm `10.33.0` are pinned in `mise.toml`. `package.json` `engines` is the compatibility floor. The default Vite `base` is relative (`./`). `BASE_URL` pins a subpath.

```
mise install
mise run ci
BASE_URL=/jwt-webtool/ mise run build:pages
mise run check:remote
```
