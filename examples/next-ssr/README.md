# mayaCharts with Next.js SSR

An App Router page with three charts. `renderShell(spec)` in a server component puts a chart in the first HTML, and the client component below imports `mayacharts/element`, which hydrates it. `render(spec, { id })` gives a static inline SVG with no JavaScript. A client component shows the live element: a button swaps the data, and selecting a bar logs the `maya-select` detail. The accent colour is the CSS custom property `--maya-accent` in `app/globals.css`.

Importing `mayacharts/element` on the server does nothing and does not throw, so it is safe in a client component.

This example depends on the repo build (`"mayacharts": "file:../.."`), so build the library at the repo root first (`npm ci && npm run build`). In a real project, install `mayacharts` from npm instead.

```sh
npm ci
npm run dev
```
