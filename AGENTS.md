# HGridX development guide

HGridX works with JSON arrays already loaded in browser memory. The app handles server requests and persistence.

- Implementation lives in `src/`, user guides and examples in `docs/` and `site/`, and regressions in `tests/`.
- When changing a public API, check the relevant guide and existing consumer behavior. See the usage and safe rendering sections of `docs/en/usage.md` for product constraints.
- Run relevant tests during development and `npm run check` before completing a change. For package layout changes, also run `npm run test:package`. For demo changes, run `npm run build:site` and `npm run test:site`.
