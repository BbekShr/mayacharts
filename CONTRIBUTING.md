# Contributing to mayaCharts

Thanks for taking the time. Bug reports, chart requests and pull requests are all welcome.

## Before you start

- **Bugs**: open an issue with the spec that shows the problem (paste it into the [builder](https://bbekshr.github.io/mayacharts/builder.html) first if you can), the browser and what you expected.
- **New chart types or spec fields**: open an issue before writing code. A new field has to be added to the types, validation, schema, docs and tests together, and some requests are deliberate non-features. Read [NON-FEATURES.md](NON-FEATURES.md) first.
- **Security problems**: do not put details in a public issue. Open an issue that only asks for a private contact, and the maintainer will reply with one.

## The contributor agreement

Every pull request needs a signed [Contributor License Agreement](CLA.md). You keep the copyright in your work and grant a licence to distribute it. This keeps ownership clear for the companies that use mayaCharts. Signing takes one comment on your first pull request; [CLA.md](CLA.md) has the exact words.

## Working on the code

You need Node 22 or later.

```bash
npm ci
npm run dev        # demo site, gallery and docs
npm test           # unit, fuzz and property tests
npm run typecheck
npm run build
npm run size       # gzip budgets; CI fails when a file is over
npm run e2e        # Playwright on four browser projects
npx prettier --check .
```

The rules that reviews hold every change to are in [CLAUDE.md](CLAUDE.md) under "Rules". The short version:

- No runtime dependencies. No function-valued spec options.
- Every value that reaches markup goes through `esc()`, and every HTML sink through `html()`.
- The core (`src/core`) stays pure: no `window` or `document`.
- Animation is transform and opacity only, with the exceptions listed in the design note at the top of `src/core/render.ts`.
- `x` is always the category and `y` the value.
- The smallest change that works. A deliberate limit gets a `// ponytail:` comment and a line in NON-FEATURES.md.
- Size budgets in `package.json` only change with the maintainer's approval.

## Pull requests

- One change per pull request, with a test that fails without it.
- Changing the spec means updating, in the same pull request, `src/core/types.ts`, `src/core/validate.ts`, the README spec tables, `schema.json`, `llms.txt`, `site/docs.html` and the CHANGELOG. `test/schema.test.ts` catches most drift.
- Add a line to the Unreleased section of CHANGELOG.md for anything a user would notice.
- Docs prose: plain sentences, no em or en dashes, no emojis.
- Use synthetic data in examples and the site. Never copy data from elsewhere.

## Licence

mayaCharts is MIT and stays MIT. See [LICENSE](LICENSE).
