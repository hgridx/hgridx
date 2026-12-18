# HGridX test commands

Run `npm ci` at the repository root and choose the commands that cover your change.

| Command | Coverage |
| --- | --- |
| `npm run check` | Package build, TypeScript checks, Node tests, and Git whitespace checks |
| `npm run test:package` | Packed consumer types, CSS, and browser examples |
| `npm run build:site` | Demo site build output |
| `npm run test:site` | Demo pages and browser behavior |
| `npm run test:browser` | Public product browser regressions |

Node tests cover the Store and selection model. Install the Playwright browsers for site and package browser checks. Record the commands and browsers used with the change.

Public browser regressions bring their own fixtures and load the product source. Run a single file with `npm run test:browser:file -- tests/hgrid/editing.browser.mjs`.
