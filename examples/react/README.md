# mayaCharts with React 19

A Vite app with one bar chart. The button swaps the data and the bars animate. Selecting a bar logs the `maya-select` detail to the console. The accent colour is the CSS custom property `--maya-accent` in `src/app.css`.

React 19 sets a property on a custom element that defines one, so the spec is passed as a JSON string, which the `spec` property accepts.

This example depends on the repo build (`"mayacharts": "file:../.."`), so build the library at the repo root first (`npm ci && npm run build`). In a real project, install `mayacharts` from npm instead.

```sh
npm ci
npm run dev
```
