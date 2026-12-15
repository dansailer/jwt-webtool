# JWT Web tool

This is the source code for a web tool that can decode JWT, verify signed JWT,
decrypt encrypted JWT, and create signed or encrypted JWT. It works nicely for
lots of cases.  It also has a few limitations; details below.

![screengrab](images/screenshot-20191115-083624.png)

## License

This code is Copyright (c) 2019-2024 Google LLC, and is released under the Apache
Source License v2.0. For information see the [LICENSE](LICENSE) file.

## Purpose

I built this as a tool that might be helpful to developers learning JWT, or
experimenting with ways to use JWT.  The output of this repo is currently
running [here](https://dinochiesa.github.io/jwt/).

## Disclaimer

This tool is not an official Google product, nor is it part of an official
Google product.

## Limitations

This tool has some limitations:
 - For signed JWT, the tool handles JWT that use ECDSA (ES256, ES384, ES512),
   RSA (RS256, RS384, RS512, PS256, PS384, PS512) or HMAC algorithms (HS256,
   HS384, HS512).

 - For encrypted JWT, specifically for key encryption, it handles JWT that use
   RSA keys and RSA algorithms (RSA-OAEP, RSA-OAEP-256), JWT that use EC keys
   and various ECDH algorithms (ECDH-ES, ECDH-ES+A128KW, ECDH-ES+A256KW) as well
   as JWT that use the PBES2 algorithms. It does not currently support the "dir"
   alg type. It supports all types of enc algorithms.

 - With either signed or encrypted JWT, this tool explicitly ignores crit headers.

 - This tool will not extract the certificate from an x5c header. Nor will it check
   thumbprints of an x5t header.

 - This tool uses EcmaScript v9, and webcrypto, which means it will run only on
   modern, current browsers.

## Design

This is a single-page web app. It has no "backend" supporting it. All JWT
signing and verifying, or encrypting or decrypting, happens within the browser.
Anything a user pastes into the UI never leaves the browser. It just needs a few
static files.

There's a shortcut: if you open the url with <baseurl>?JWT_HERE, it will decode *that* JWT.   It
saves you a step, pasting in your own JWT. If you're paranoid you can also use
the # as a separator.

You may want to fork this and bundle it into an intranet, to allow developers
within a company to experiment with JWT. You can also run it from a file:// URL.

From my perspective, there's no security issue with using the [publicly hosted
tool](https://dinochiesa.github.io/jwt/), but your company's security auditors
may not agree..

## Dependencies

The web app depends on
* [Bootstrap 5.0](https://getbootstrap.com/docs/5.0) - for UI and styling
* [node-jose](https://github.com/cisco/node-jose) - for JWT
* [CodeMirror](https://codemirror.net/) - for the in-browser editors
* [webcrypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API) - for generating RSA and ECDSA keys


## Build Dependencies

This tool uses [webpack v5](https://webpack.js.org/) for bundling the assets.


## Please send pull requests

Constructive feedback is always appreciated.
PR's will be appreciated.


## Developing

This repo uses [mise](https://mise.jdx.dev) for Node.js, pnpm, and the other
dev tools. Install mise, then from the repo root:

```
mise install
mise run install
```

`mise install` installs the pinned tools from `mise.lock`. `mise run install`
installs the locked pnpm packages. Tasks:

| Task | What it does |
| --- | --- |
| `lint` | ESLint |
| `lint:actions` | jactionlint and shellcheck on `.github/workflows` |
| `test` | unit tests |
| `audit` | fail on high or critical dependency advisories |
| `build` | production bundle |
| `build:pages` | production bundle; set `BASE_URL` for a subpath |
| `check:remote` | reject analytics, tag managers, and remote downloads |
| `ci` | lint, lint:actions, audit, test, build, and check:remote |
| `devbuild` | development bundle with source maps |
| `watch` | rebuild when source files change |

To build a "development" distribution:

```
mise run devbuild
```

This build will allow you to run the page and debug with the browser dev tools,
and see the original source lines in your in-browser debugger. You can load the
page via a file:/// url, and it will work just fine. For that, open a Chrome
browser tab (or whatever browser you use) to
file:///path/to/dist/index.html .

During development, I prefer to use the webpack "watch" capability, which
rebuilds as I modify the source code. To do that, execute this in a terminal:

```
mise run watch
```

The above command will run "forever", and will rebundle when any source file
changes. When you save a file, wait a few seconds for the build, maybe 5
seconds, and then just click the reload button in the browser tab, to see the
updates.


To build a production distribution:

```
mise run build
```

By default, asset paths are rooted at `/`. To build for a subpath deployment
such as GitHub Pages project sites, set `BASE_URL`:

```
BASE_URL=/jwt-webtool/ mise run build:pages
```

The CI workflow builds with `BASE_URL=/<repository-name>/` automatically when
deploying to GitHub Pages.

## Testing

Run the unit test suite with:

```
mise run test
```

For watch mode during development:

```
pnpm run test:watch
```

## GitHub Pages

The `.github/workflows/ci.yml` workflow installs the tools in `mise.lock` and
runs `mise run ci`: lint, jactionlint, tests, high and critical dependency
advisories, the production build, and a check that rejects analytics, tag
managers, and any asset downloaded from another site. It then builds the
GitHub Pages bundle and runs that check again. Pushes to `main` also deploy
the built `dist/` directory to GitHub Pages. Dependabot
(`.github/dependabot.yml`) opens pull requests for the pnpm lockfile and
for the GitHub Actions pins.

After the first successful deploy, enable Pages in the repository settings with
**Source: GitHub Actions**.

For a manual redeploy with a custom base path, use **Actions → CI and GitHub
Pages → Run workflow** and set `base_url` (for example `/` or `/jwt-webtool/`).

## Warnings

When you run `pnpm run build` or `pnpm run watch` you may see warnings, especiall
with regard to Bootstrap and its use of the deprecated `@import` rather than
`@use`.  This is apparently benign. As of 2024 December 16, there is no
workarund to avoid this. The scss compilation tool is suggesting to move away
from `@import` but there is no version of bootstrap that has converted, yet.
We'll resolve this warning in the future.


## Acknowledgments

Thanks to <a href='https://github.com/rdavydov'>@rdavydov</a> for suggesting and implementing the dark mode for this tool.

## Bugs / Feature Gaps

* For verification of signed JWT, or creation of encrypted JWT, it is not
  possible to use an x509v3 certificate for the source of the public key. You
  need to extract the public key yourself.
