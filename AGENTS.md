# AGENTS.md

Static React + Vite catalog of open energy datasets. Each dataset is a YAML file in `datasets/<category>/`. `scripts/catalog.ts` validates those files and generates `src/catalog.json` and the README tables.

## Install

Requires Node.js 24 or newer, which runs `.ts` files natively.

```sh
npm ci
```

## Test

```sh
npm test         # regenerates the catalog, then runs src/*.test.ts with node --test
npm run build    # catalog + tsc type check + vite build to dist/
```

CI (`.github/workflows/catalog.yml`) runs both, then fails if `README.md` differs from the committed file. After editing datasets or `scripts/catalog.ts`, run `npm run catalog` and commit the updated `README.md`.

## Run

```sh
npm run dev      # local preview at http://localhost:5173
npm run preview  # serve the built dist/
```

## Leave alone

- Generated files: `src/catalog.json` and `dist/` (both gitignored). Also leave the table rows under `<!-- datasets:... -->` markers in `README.md`. Change the YAML and regenerate them instead of editing them by hand.
- The `<!-- datasets:... -->` markers. Each dataset folder needs a matching marker, or the generator fails.
- `package-lock.json`, unless dependencies change. Use `npm ci`, not `npm install`.
- `LICENSE` and the GitHub Pages deploy job in the workflow.
