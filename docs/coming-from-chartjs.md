# Coming from Chart.js

This guide maps common Chart.js v4 configurations onto mayaCharts specs. It is a translation table, not a comparison. Both libraries draw charts from data and options; they differ in how the options are shaped.

## What changes in the mental model

- **One JSON spec.** A Chart.js chart is a `type`, a `data` object (parallel `labels` and `datasets` arrays) and an `options` object. A mayaCharts chart is one flat object: `type`, `data` (an array of row objects) and a handful of field names. The spec is plain JSON, so it can be stored, diffed, generated and rendered on a server.
- **Rows, not parallel arrays.** Chart.js datasets hold one array of numbers per series, aligned with `labels`. mayaCharts takes rows such as `{ month: "Jan", region: "North", sales: 12 }` and you name the fields: `x` is the category, `y` is the value, and `series` splits one `y` into several series.
- **`x` is always the category and `y` the value.** This holds for horizontal bars too. In Chart.js a horizontal bar sets `indexAxis: "y"` and you then think of the axes the other way round. In mayaCharts you add `horizontal: true` and keep `x` and `y` as they were.
- **No function-valued options.** Chart.js accepts callbacks for tick labels, tooltip text, colours and more. A mayaCharts spec holds no functions. Formatting is declarative through `format` (presets, templates or Intl options), `locale` and `currency`. See [NON-FEATURES.md](../NON-FEATURES.md).
- **Theming by CSS custom properties.** Colours, fonts and radii are `--maya-*` properties on the `maya-chart` element (or the `theme` field of the spec), not options on a chart instance. Light and dark follow the page's `color-scheme`.
- **Element or `render()`.** There is no canvas and no instance to create and destroy. In a page you write a `<maya-chart>` element and set its `spec` property. On a server, or anywhere without a DOM, `render(spec)` returns an SVG string. The two share one core.

A minimal page:

```html
<script type="module">
  import "mayacharts/element";
</script>
<maya-chart id="chart" style="height: 320px"></maya-chart>
<script type="module">
  document.getElementById("chart").spec = { type: "bar", x: "month", y: "sales", data: rows };
</script>
```

Charts from the optional modules (sunburst, treemap, sankey and others) need their own import first, for example `import "mayacharts/hierarchy"`. The sections below say which one each type needs.

## Chart by chart

In each pair, the Chart.js config is the typical shape and the mayaCharts spec is the equivalent. Data is synthetic.

### Bar

Chart.js:

```js
new Chart(ctx, {
  type: "bar",
  data: {
    labels: ["Jan", "Feb", "Mar"],
    datasets: [{ label: "Sales", data: [12, 19, 8] }],
  },
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "bar",
  x: "month",
  y: "sales",
  titles: { sales: "Sales" },
  data: [
    { month: "Jan", sales: 12 },
    { month: "Feb", sales: 19 },
    { month: "Mar", sales: 8 },
  ],
}
```

A dataset `label` becomes a title for the field (`titles`), keyed by field name.

### Horizontal bar

Chart.js:

```js
new Chart(ctx, {
  type: "bar",
  data: {
    labels: ["Alpha", "Beta", "Gamma"],
    datasets: [{ label: "Score", data: [42, 31, 27] }],
  },
  options: { indexAxis: "y" },
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "bar",
  horizontal: true,
  x: "team",
  y: "score",
  sort: "desc",
  data: [
    { team: "Alpha", score: 42 },
    { team: "Beta", score: 31 },
    { team: "Gamma", score: 27 },
  ],
}
```

`x` stays the category. `sort` and `limit` are spec fields; with Chart.js the order is whatever order you pass the data in.

### Stacked bar

Chart.js:

```js
new Chart(ctx, {
  type: "bar",
  data: {
    labels: ["Q1", "Q2", "Q3"],
    datasets: [
      { label: "North", data: [10, 14, 9] },
      { label: "South", data: [7, 5, 11] },
    ],
  },
  options: {
    scales: { x: { stacked: true }, y: { stacked: true } },
  },
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "bar",
  x: "quarter",
  y: "sales",
  series: "region",
  stack: true,
  data: [
    { quarter: "Q1", region: "North", sales: 10 },
    { quarter: "Q1", region: "South", sales: 7 },
    { quarter: "Q2", region: "North", sales: 14 },
    { quarter: "Q2", region: "South", sales: 5 },
    { quarter: "Q3", region: "North", sales: 9 },
    { quarter: "Q3", region: "South", sales: 11 },
  ],
}
```

One dataset per series becomes one row per category and series, with `series` naming the field that tells them apart. Without `stack` the same spec draws grouped bars. `stack: "percent"` draws shares.

### Line

Chart.js:

```js
new Chart(ctx, {
  type: "line",
  data: {
    labels: ["2025-01", "2025-02", "2025-03"],
    datasets: [{ label: "Visits", data: [120, 150, 135] }],
  },
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "line",
  x: "month",
  y: "visits",
  data: [
    { month: "2025-01-01", visits: 120 },
    { month: "2025-02-01", visits: 150 },
    { month: "2025-03-01", visits: 135 },
  ],
}
```

ISO 8601 dates on a line, area or vertical bar get a time axis without an adapter library. Set `xType: "category"` to keep them as plain labels.

### Area

Chart.js:

```js
new Chart(ctx, {
  type: "line",
  data: {
    labels: ["Jan", "Feb", "Mar"],
    datasets: [{ label: "Users", data: [30, 45, 40], fill: true }],
  },
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "area",
  x: "month",
  y: "users",
  data: [
    { month: "Jan", users: 30 },
    { month: "Feb", users: 45 },
    { month: "Mar", users: 40 },
  ],
}
```

Area is its own type. `stack: true` stacks several series and `stack: "stream"` draws a streamgraph.

### Multi-series line

Chart.js:

```js
new Chart(ctx, {
  type: "line",
  data: {
    labels: ["Jan", "Feb", "Mar"],
    datasets: [
      { label: "2024", data: [10, 12, 11], borderDash: [5, 5] },
      { label: "2025", data: [13, 15, 14] },
    ],
  },
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "line",
  x: "month",
  y: "sales",
  series: "year",
  dash: ["2024"],
  data: [
    { month: "Jan", year: "2024", sales: 10 },
    { month: "Feb", year: "2024", sales: 12 },
    { month: "Mar", year: "2024", sales: 11 },
    { month: "Jan", year: "2025", sales: 13 },
    { month: "Feb", year: "2025", sales: 15 },
    { month: "Mar", year: "2025", sales: 14 },
  ],
}
```

`dash` lists the series values drawn dashed. With two to eight series the line names each one at its right end, so the legend is dropped unless you set `legend` yourself. Per-series line width is not a spec option; `emphasis` draws chosen series with a heavier stroke.

### Bar and line on two axes

Chart.js:

```js
new Chart(ctx, {
  data: {
    labels: ["Jan", "Feb", "Mar"],
    datasets: [
      { type: "bar", label: "Revenue", data: [100, 120, 90], yAxisID: "y" },
      { type: "line", label: "Customers", data: [20, 24, 19], yAxisID: "y1" },
    ],
  },
  options: { scales: { y1: { position: "right" } } },
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "bar",
  x: "month",
  y: "revenue",
  y2: "customers",
  format: { revenue: "currency", customers: "integer" },
  data: [
    { month: "Jan", revenue: 100, customers: 20 },
    { month: "Feb", revenue: 120, customers: 24 },
    { month: "Mar", revenue: 90, customers: 19 },
  ],
}
```

On a vertical bar, `y2` draws a second field as a line on a right axis.

### Pie and doughnut

Chart.js:

```js
new Chart(ctx, {
  type: "doughnut",
  data: {
    labels: ["Desktop", "Mobile", "Tablet"],
    datasets: [{ data: [55, 35, 10] }],
  },
});
```

mayaCharts has no pie type. A one-level sunburst is a ring of slices, and it can drill into a second level when `path` lists more fields. Import `mayacharts/hierarchy` first.

```js
// mayaCharts
{
  type: "sunburst",
  path: ["device"],
  y: "share",
  data: [
    { device: "Desktop", share: 55 },
    { device: "Mobile", share: 35 },
    { device: "Tablet", share: 10 },
  ],
}
```

For part-to-whole without angles, `waffle` (same module) draws one square per unit and `treemap` draws areas. The Chart.js options `cutout` and `rotation` have no counterpart.

### Scatter

Chart.js:

```js
new Chart(ctx, {
  type: "scatter",
  data: {
    datasets: [
      {
        label: "Stores",
        data: [
          { x: 10, y: 20 },
          { x: 15, y: 10 },
          { x: 22, y: 30 },
        ],
      },
    ],
  },
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "scatter",
  x: "traffic",
  y: "sales",
  name: "store",
  data: [
    { store: "A", traffic: 10, sales: 20 },
    { store: "B", traffic: 15, sales: 10 },
    { store: "C", traffic: 22, sales: 30 },
  ],
}
```

Scatter is the one type whose `x` is numeric. `name` titles each point in the tooltip. `xScale` and `yScale` take `"log"`.

### Bubble

Chart.js:

```js
new Chart(ctx, {
  type: "bubble",
  data: {
    datasets: [
      {
        label: "Countries",
        data: [
          { x: 331, y: 23, r: 12 },
          { x: 83, y: 4, r: 7 },
        ],
      },
    ],
  },
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "scatter",
  x: "population",
  y: "gdp",
  size: "area",
  name: "country",
  select: "multi",
  data: [
    { country: "Alpha", population: 331, gdp: 23, area: 9.8 },
    { country: "Beta", population: 83, gdp: 4, area: 0.4 },
  ],
}
```

A bubble chart is a scatter with `size`. The field is scaled by area, so you pass the quantity itself rather than a pixel radius `r`.

### Radar

Chart.js:

```js
new Chart(ctx, {
  type: "radar",
  data: {
    labels: ["Speed", "Reach", "Cost"],
    datasets: [{ label: "Plan A", data: [4, 3, 5] }],
  },
});
```

mayaCharts (import `mayacharts/radial`):

```js
// mayaCharts
{
  type: "radial",
  form: "line",
  x: "trait",
  y: "score",
  series: "plan",
  data: [
    { trait: "Speed", plan: "A", score: 4 },
    { trait: "Reach", plan: "A", score: 3 },
    { trait: "Cost", plan: "A", score: 5 },
  ],
}
```

Without `form: "line"`, `radial` draws radial bars. Radar has no area fill.

## Options

| Chart.js                                       | mayaCharts                                                                                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options.plugins.title.text`                   | `title`, which can hold data tokens such as `{max.x}` and `{total}`. `subtitle` adds a second line                                                   |
| `datasets[].label`                             | `titles: { field: "Name" }`, keyed by field, used on the axis, tooltip, legend and data table                                                        |
| `options.plugins.legend.display`, `position`   | `legend`: `true`, `false`, `"top"`, `"bottom"` or `"right"`. Clicking a legend entry toggles that series                                             |
| `options.plugins.tooltip.enabled`              | `tooltip: false`. `tooltip: { fields: [...] }` adds rows. Tooltip callbacks have no counterpart; use `format` and `titles`                           |
| `scales.y.ticks.callback`                      | `format`: a preset (`"currency"`, `"percent"`, `"integer"`, `"date"`), a template such as `"{value:percent} gross"`, or Intl options, keyed by field |
| `scales.y.title.text`                          | `titles` for the field; axis titles come from it                                                                                                     |
| `scales.y.min`, `scales.y.max`                 | `yDomain: [min, max]` (`xDomain` on scatter). Value axes start at zero unless `yDomain` says otherwise                                               |
| `scales.y.type: "logarithmic"`                 | `yScale: "log"` (line, scatter, beeswarm) and `xScale: "log"` (scatter)                                                                              |
| `scales.x.type: "time"` with a date adapter    | `xType: "time"`, or leave it on `auto` for ISO 8601 dates. No adapter                                                                                |
| `scales.x.display: false`                      | `xAxis: false`, `yAxis: false`                                                                                                                       |
| `scales.y.grid.display`                        | `grid: false`                                                                                                                                        |
| `backgroundColor`, `borderColor`               | `colors`: an array of up to 8, or a map by series name. Or `theme.accent` and `theme.series1` to `series8`. Tone by value: `colorBy`                 |
| `Chart.defaults.font`, `Chart.defaults.color`  | `theme.font`, `theme.fontSize`, `theme.fg`, or `--maya-font` and `--maya-fg` in CSS on the element                                                   |
| `options.responsive`, `maintainAspectRatio`    | The chart fills the height its container gives it. Size the element with CSS                                                                         |
| `options.animation`                            | `animate: false` turns animation off. Entrance and update motion otherwise run on their own and stop under reduced motion. No duration or easing     |
| `options.onClick`, `options.onHover`           | Events on the element: `maya-select` (a mark chosen, with `select` on), `maya-view` (drill, zoom, legend toggle), `maya-drill-leaf`                  |
| `chart.update()` after editing `data.datasets` | Assign `el.data = newRows` or `el.spec = newSpec`. The chart animates the change, keyed by category                                                  |
| `chart.destroy()`                              | Remove the element. There is nothing else to dispose                                                                                                 |
| `chartjs-plugin-annotation` lines and boxes    | `rules` (value, category, band and slope lines, at most 4) and `annotate`                                                                            |
| `chartjs-plugin-datalabels`                    | `labels: true` for values on marks                                                                                                                   |
| `chartjs-plugin-zoom`                          | `zoom: true` on line, area and scatter: drag to zoom, `+` and `-` keys                                                                               |
| Floating bars for running totals               | `type: "waterfall"` with `totals`                                                                                                                    |
| Server-side canvas rendering                   | `render(spec, { width, height })` returns an SVG string with no DOM. `renderShell` returns the element with a Declarative Shadow DOM                 |
| Accessibility                                  | A hidden data table, a title and description (`description` overrides) and keyboard navigation are on by default                                     |

### Clicks and selection

```js
const chart = document.querySelector("maya-chart");
chart.spec = { type: "bar", x: "month", y: "sales", select: true, data: rows };
chart.addEventListener("maya-select", (e) => {
  console.log(e.detail.target);
});
```

Selection is part of the spec (`select: true` or `"multi"`), so click behaviour is something you turn on and then listen for.

### Updating data

```js
// Chart.js
chart.data.datasets[0].data = [14, 21, 9];
chart.update();

// mayaCharts
chart.data = [
  { month: "Jan", sales: 14 },
  { month: "Feb", sales: 21 },
  { month: "Mar", sales: 9 },
];
```

## What has no equivalent

- **Plugins.** Chart.js has a plugin API. mayaCharts does not: chart types are built into the library or its modules. Plugin features that exist as spec fields are listed in the table above.
- **Function-valued options.** Scriptable options, `ticks.callback`, tooltip callbacks and `generateLabels` are not accepted, because the spec is data only. Use `format`, `titles`, `colorBy` and `text`.
- **Canvas.** mayaCharts draws SVG. There is no canvas or WebGL renderer, and past 10000 marks a chart rolls rows up or thins them.
- **Pie, doughnut and polar area as types.** A one-level sunburst, a waffle or a treemap stands in for a pie. Polar area has no counterpart.
- **Per-element styling.** Line width, opacity and border style per dataset or per point are not spec options. `dash` and `emphasis` cover two common cases.
- **Line interpolation.** The spec has no `tension`, `stepped` or curve option.
- **Framework wrappers.** There is no `react-chartjs-2` equivalent. `<maya-chart>` is a standard custom element and works in React, Vue, Svelte and Angular; the README has examples under Frameworks.
- **Time zones.** Time axes are UTC.

The full list of deliberate exclusions and known limits is in [NON-FEATURES.md](../NON-FEATURES.md). The spec reference is in the [README](../README.md#the-spec) and on the [docs page](https://bbekshr.github.io/mayacharts/docs.html).
