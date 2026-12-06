# Coming from ECharts

This guide maps common Apache ECharts v5 options onto mayaCharts specs. It is a translation table, not a comparison. Both libraries turn data and options into charts; they differ in how the options are shaped.

## What changes in the mental model

- **One JSON spec.** An ECharts `option` is a tree of components (`title`, `legend`, `tooltip`, `xAxis`, `yAxis`, `series`) that you wire together. A mayaCharts chart is one flat object: `type`, `data` and a handful of field names. The spec is plain JSON, so it can be stored, diffed, generated and rendered on a server.
- **Rows, not series arrays.** ECharts usually keeps category names in `xAxis.data` and numbers in `series[].data`, or uses `dataset` with `encode`. mayaCharts takes only rows such as `{ month: "Jan", region: "North", sales: 12 }` and you name the fields: `x` is the category, `y` is the value, and `series` splits one `y` into several series. This is close to ECharts `dataset` with `encode`, with the encoding written as field names on the spec.
- **`x` is always the category and `y` the value.** A horizontal bar in ECharts swaps the axis types (`xAxis` becomes the value axis). In mayaCharts you add `horizontal: true` and keep `x` and `y` as they were.
- **No function-valued options.** ECharts accepts functions for formatters, `symbolSize`, colours and more. A mayaCharts spec holds no functions. Formatting is declarative through `format` (presets, templates or Intl options), `locale` and `currency`. See [NON-FEATURES.md](../NON-FEATURES.md).
- **Theming by CSS custom properties.** Colours, fonts and radii are `--maya-*` properties on the `maya-chart` element (or the `theme` field of the spec), not a registered theme object. Light and dark follow the page's `color-scheme`.
- **Element or `render()`.** There is no `init` and no instance to `dispose`. In a page you write a `<maya-chart>` element and set its `spec` property. On a server, or anywhere without a DOM, `render(spec)` returns an SVG string. The two share one core. mayaCharts always draws SVG.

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

Charts from the optional modules (sunburst, treemap, sankey, gauge, funnel, boxplot and others) need their own import first, for example `import "mayacharts/flow"`. The sections below say which one each type needs.

## Chart by chart

In each pair, the ECharts option is the typical shape and the mayaCharts spec is the equivalent. Data is synthetic.

### Bar

ECharts:

```js
chart.setOption({
  xAxis: { type: "category", data: ["Jan", "Feb", "Mar"] },
  yAxis: { type: "value" },
  series: [{ type: "bar", name: "Sales", data: [12, 19, 8] }],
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

A series `name` becomes a title for the field (`titles`), keyed by field name.

### Horizontal bar

ECharts:

```js
chart.setOption({
  yAxis: { type: "category", data: ["Alpha", "Beta", "Gamma"] },
  xAxis: { type: "value" },
  series: [{ type: "bar", data: [42, 31, 27] }],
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

`x` stays the category. `sort` and `limit` are spec fields; ECharts orders categories by the order of `xAxis.data`, or by a `dataset` transform.

### Stacked bar

ECharts:

```js
chart.setOption({
  tooltip: { trigger: "axis" },
  legend: {},
  xAxis: { type: "category", data: ["Q1", "Q2", "Q3"] },
  yAxis: { type: "value" },
  series: [
    { type: "bar", name: "North", stack: "total", data: [10, 14, 9] },
    { type: "bar", name: "South", stack: "total", data: [7, 5, 11] },
  ],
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

One `series` entry per group becomes one row per category and series, with `series` naming the field that tells them apart. The shared `stack` name becomes a boolean. Without `stack` the same spec draws grouped bars, and `stack: "percent"` draws shares. The legend and an axis tooltip are on by default.

### Line

ECharts:

```js
chart.setOption({
  xAxis: { type: "category", data: ["2025-01", "2025-02", "2025-03"] },
  yAxis: { type: "value" },
  series: [{ type: "line", name: "Visits", data: [120, 150, 135] }],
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

ISO 8601 dates on a line, area or vertical bar get a time axis, the counterpart of ECharts `xAxis.type: "time"`. Set `xType: "category"` to keep them as plain labels. The spec has no `smooth` option.

### Area

ECharts:

```js
chart.setOption({
  xAxis: { type: "category", data: ["Jan", "Feb", "Mar"] },
  yAxis: { type: "value" },
  series: [{ type: "line", areaStyle: {}, data: [30, 45, 40] }],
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

Area is its own type. `stack: true` stacks several series and `stack: "stream"` draws a streamgraph (ECharts has a separate `themeRiver` series for that).

### Multi-series line

ECharts:

```js
chart.setOption({
  legend: {},
  xAxis: { type: "category", data: ["Jan", "Feb", "Mar"] },
  yAxis: { type: "value" },
  series: [
    { type: "line", name: "2024", data: [10, 12, 11], lineStyle: { type: "dashed" } },
    { type: "line", name: "2025", data: [13, 15, 14] },
  ],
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

`dash` lists the series values drawn dashed. With two to eight series the line names each one at its right end, so the legend is dropped unless you set `legend` yourself. `emphasis` draws chosen series with a heavier stroke.

### Bar and line on two axes

ECharts:

```js
chart.setOption({
  xAxis: { type: "category", data: ["Jan", "Feb", "Mar"] },
  yAxis: [{ type: "value" }, { type: "value" }],
  series: [
    { type: "bar", name: "Revenue", data: [100, 120, 90] },
    { type: "line", name: "Customers", yAxisIndex: 1, data: [20, 24, 19] },
  ],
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

ECharts:

```js
chart.setOption({
  series: [
    {
      type: "pie",
      radius: ["40%", "70%"],
      data: [
        { name: "Desktop", value: 55 },
        { name: "Mobile", value: 35 },
        { name: "Tablet", value: 10 },
      ],
    },
  ],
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

For part-to-whole without angles, `waffle` (same module) draws one square per unit and `treemap` draws areas. The ECharts `roseType` option has no counterpart.

### Scatter

ECharts:

```js
chart.setOption({
  xAxis: {},
  yAxis: {},
  series: [
    {
      type: "scatter",
      data: [
        [10, 20],
        [15, 10],
        [22, 30],
      ],
    },
  ],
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

ECharts:

```js
chart.setOption({
  xAxis: {},
  yAxis: {},
  series: [
    {
      type: "scatter",
      symbolSize: (value) => Math.sqrt(value[2]) * 8,
      data: [
        [331, 23, 9.8],
        [83, 4, 0.4],
      ],
    },
  ],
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

`size` names the field and replaces the `symbolSize` function. It is scaled by area (square root scale), so you pass the quantity itself.

### Heatmap

ECharts:

```js
chart.setOption({
  xAxis: { type: "category", data: ["Mon", "Tue", "Wed"] },
  yAxis: { type: "category", data: ["Morning", "Evening"] },
  visualMap: { min: 0, max: 10, calculable: true },
  series: [
    {
      type: "heatmap",
      data: [
        [0, 0, 5],
        [1, 0, 7],
        [2, 0, 3],
        [0, 1, 9],
        [1, 1, 2],
        [2, 1, 6],
      ],
    },
  ],
});
```

mayaCharts:

```js
// mayaCharts
{
  type: "heatmap",
  x: "day",
  series: "slot",
  y: "visits",
  data: [
    { day: "Mon", slot: "Morning", visits: 5 },
    { day: "Tue", slot: "Morning", visits: 7 },
    { day: "Wed", slot: "Morning", visits: 3 },
    { day: "Mon", slot: "Evening", visits: 9 },
    { day: "Tue", slot: "Evening", visits: 2 },
    { day: "Wed", slot: "Evening", visits: 6 },
  ],
}
```

In ECharts the cells are `[xIndex, yIndex, value]` triples into two category lists. In mayaCharts each row names its own column (`x`) and row (`series`), and the colour ramp and its legend come from the values, so there is no `visualMap`. `colorScale` takes `"rank"`, `"quantile"` or `"log"` for skewed data.

### Treemap

ECharts:

```js
chart.setOption({
  series: [
    {
      type: "treemap",
      data: [
        {
          name: "West",
          children: [
            { name: "CA", value: 50 },
            { name: "WA", value: 20 },
          ],
        },
        { name: "East", children: [{ name: "NY", value: 40 }] },
      ],
    },
  ],
});
```

mayaCharts (import `mayacharts/hierarchy`):

```js
// mayaCharts
{
  type: "treemap",
  path: ["region", "state"],
  y: "revenue",
  drill: true,
  data: [
    { region: "West", state: "CA", revenue: 50 },
    { region: "West", state: "WA", revenue: 20 },
    { region: "East", state: "NY", revenue: 40 },
  ],
}
```

The nested `children` tree becomes flat rows with one field per level, listed outer to inner in `path`. With `drill` a click zooms into a branch and a breadcrumb leads back.

### Sankey

ECharts:

```js
chart.setOption({
  series: [
    {
      type: "sankey",
      data: [{ name: "Visits" }, { name: "Signups" }, { name: "Paid" }, { name: "Left" }],
      links: [
        { source: "Visits", target: "Signups", value: 30 },
        { source: "Visits", target: "Left", value: 70 },
        { source: "Signups", target: "Paid", value: 12 },
        { source: "Signups", target: "Left", value: 18 },
      ],
    },
  ],
});
```

mayaCharts (import `mayacharts/flow`):

```js
// mayaCharts
{
  type: "sankey",
  path: ["from", "to"],
  y: "flow",
  data: [
    { from: "Visits", to: "Signups", flow: 30 },
    { from: "Visits", to: "Left", flow: 70 },
    { from: "Signups", to: "Paid", flow: 12 },
    { from: "Signups", to: "Left", flow: 18 },
  ],
}
```

Links are rows. The nodes are inferred from the names, so there is no `nodes` list. `source` and `target` become the two fields of `path`, and `value` becomes `y`.

### Gauge

ECharts:

```js
chart.setOption({
  series: [
    {
      type: "gauge",
      min: 0,
      max: 100,
      data: [{ value: 52, name: "NPS" }],
    },
  ],
});
```

mayaCharts (import `mayacharts/radial`):

```js
// mayaCharts
{
  type: "gauge",
  y: "nps",
  yDomain: [0, 100],
  colorBy: { target: 60, warn: 40 },
  titles: { nps: "NPS" },
  data: [{ nps: 52 }],
}
```

`min` and `max` become `yDomain`. Colour bands for good, at risk and off track come from `colorBy` with a `target` and a `warn` value, using the theme's `good`, `warn` and `bad` tokens. `arc` sets the sweep: 180, 270 or 360 degrees.

### Funnel

ECharts:

```js
chart.setOption({
  series: [
    {
      type: "funnel",
      data: [
        { name: "Visits", value: 12000 },
        { name: "Signups", value: 2900 },
        { name: "Paid", value: 1100 },
      ],
    },
  ],
});
```

mayaCharts (import `mayacharts/stats`):

```js
// mayaCharts
{
  type: "funnel",
  x: "stage",
  y: "count",
  data: [
    { stage: "Visits", count: 12000 },
    { stage: "Signups", count: 2900 },
    { stage: "Paid", count: 1100 },
  ],
}
```

The tooltip and data table show each stage as a share of the previous stage and of the first. When the stages are fields of one row, list them in `y` instead and leave `x` out: `y: ["visits", "signups", "paid"]`.

### Boxplot

ECharts:

```js
chart.setOption({
  xAxis: { type: "category", data: ["North", "South"] },
  yAxis: { type: "value" },
  series: [
    {
      type: "boxplot",
      data: [
        [95, 105, 120, 140, 160],
        [80, 90, 100, 115, 130],
      ],
    },
  ],
});
```

mayaCharts (import `mayacharts/stats`):

```js
// mayaCharts
{
  type: "boxplot",
  x: "region",
  y: "sales",
  name: "store",
  data: [
    { region: "North", store: "N1", sales: 95 },
    { region: "North", store: "N2", sales: 105 },
    { region: "North", store: "N3", sales: 120 },
    { region: "North", store: "N4", sales: 140 },
    { region: "North", store: "N5", sales: 160 },
    { region: "South", store: "S1", sales: 80 },
    { region: "South", store: "S2", sales: 90 },
    { region: "South", store: "S3", sales: 100 },
    { region: "South", store: "S4", sales: 115 },
    { region: "South", store: "S5", sales: 130 },
  ],
}
```

The ECharts series takes five numbers per box that you compute beforehand (for example with `echarts.dataTool.prepareBoxplotData`). mayaCharts takes the raw rows and works out the quartiles, so you pass observations, one row each. `name` titles a point in the tooltip. If you only have the five summary numbers, there is no spec to feed them in directly.

## Options

| ECharts                                          | mayaCharts                                                                                                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `title.text`, `title.subtext`                    | `title` (which can hold data tokens such as `{max.x}` and `{total}`) and `subtitle`                                                                          |
| `series[].name`                                  | `titles: { field: "Name" }`, keyed by field, used on the axis, tooltip, legend and data table                                                                |
| `legend`, `legend.show`, `legend.orient`         | `legend`: `true`, `false`, `"top"`, `"bottom"` or `"right"`. Clicking a legend entry toggles that series                                                     |
| `tooltip`, `tooltip.trigger: "axis"`             | `tooltip: true` (the default) or `false`. `tooltip: { fields: [...] }` adds rows. `tooltip.formatter` has no counterpart; use `format` and `titles`          |
| `axisLabel.formatter` (string or function)       | `format`: a preset (`"currency"`, `"percent"`, `"integer"`, `"date"`), a template such as `"{value:percent} gross"`, or Intl options, keyed by field         |
| `xAxis.name`, `yAxis.name`                       | `titles` for the field                                                                                                                                       |
| `yAxis.min`, `yAxis.max`                         | `yDomain: [min, max]` (`xDomain` on scatter). Value axes start at zero unless `yDomain` says otherwise                                                       |
| `yAxis.type: "log"`                              | `yScale: "log"` (line, scatter, beeswarm) and `xScale: "log"` (scatter)                                                                                      |
| `xAxis.type: "time"`                             | `xType: "time"`, or leave it on `auto` for ISO 8601 dates. UTC only                                                                                          |
| `xAxis.show`, `yAxis.show`                       | `xAxis`, `yAxis`                                                                                                                                             |
| `xAxis.splitLine`, `yAxis.splitLine`             | `grid: false`                                                                                                                                                |
| `color: [...]`, `itemStyle.color`                | `colors`: an array of up to 8, or a map by series name (by `path[0]` value on treemap and sunburst, by node name on sankey). Or `theme.series1` to `series8` |
| `visualMap`                                      | A ramp from the values: `colorBy` with a numeric field on other types, and the built-in ramp on `heatmap` and `hexmap`. `colorScale` for the mapping         |
| `echarts.registerTheme`, `init(el, "dark")`      | `registerTheme(name, tokens)` and `theme: "name"`, the ready-made sets in `mayacharts/themes`, or `--maya-*` in CSS. Dark follows `color-scheme`             |
| `textStyle.fontFamily`, `textStyle.fontSize`     | `theme.font`, `theme.fontSize`, or `--maya-font` in CSS on the element                                                                                       |
| `label.show`                                     | `labels: true` for values on marks                                                                                                                           |
| `markLine`, `markArea`, `markPoint`              | `rules` (value, category, band and slope lines, at most 4) and `annotate` (`"max"`, `"min"`, `"first"`, `"last"` or `{ x, text }`)                           |
| `dataZoom`                                       | `zoom: true` on line, area and scatter: drag to zoom, `+` and `-` keys. `el.view.window` sets a range from code                                              |
| `chart.resize()`, `renderer`                     | The chart fills its container and resizes with it. SVG only                                                                                                  |
| `animation`, `animationDuration`                 | `animate: false` turns animation off. Entrance and update motion otherwise run on their own and stop under reduced motion. No duration or easing             |
| `chart.on("click", fn)`                          | Events on the element: `maya-select` (a mark chosen, with `select` on), `maya-view` (drill, zoom, legend toggle), `maya-drill-leaf`                          |
| `chart.setOption({ series: [...] })` for updates | Assign `el.data = newRows` or `el.spec = newSpec`. The chart animates the change, keyed by category                                                          |
| `chart.dispose()`                                | Remove the element                                                                                                                                           |
| `chart.dispatchAction`                           | Properties: `el.view` (measure, drill, zoom window, hidden series) and `el.selected`                                                                         |
| `aria`                                           | On by default: a hidden data table, a title and description (`description` overrides) and keyboard navigation                                                |
| ECharts server-side rendering to SVG             | `render(spec, { width, height })` returns an SVG string with no DOM. `renderShell` returns the element with a Declarative Shadow DOM                         |

### Clicks and selection

```js
// ECharts
chart.on("click", (params) => console.log(params.name, params.value));

// mayaCharts
const el = document.querySelector("maya-chart");
el.spec = { type: "bar", x: "month", y: "sales", select: true, data: rows };
el.addEventListener("maya-select", (e) => console.log(e.detail.target));
```

Selection is part of the spec (`select: true` or `"multi"`), so click behaviour is something you turn on and then listen for.

### Updating data

```js
// ECharts
chart.setOption({ series: [{ data: [14, 21, 9] }] });

// mayaCharts
el.data = [
  { month: "Jan", sales: 14 },
  { month: "Feb", sales: 21 },
  { month: "Mar", sales: 9 },
];
```

## What has no equivalent

- **Function-valued options.** Formatters, `symbolSize`, `itemStyle.color` functions and `tooltip.formatter` are not accepted, because the spec is data only. Use `format`, `titles`, `colorBy` and `text`.
- **Canvas and WebGL.** mayaCharts draws SVG only. There is no canvas renderer and no ECharts GL counterpart, and past 10000 marks a chart rolls rows up or thins them.
- **Maps and geo.** The only map is `hexmap` of the 50 US states, DC and PR (import `mayacharts/geo`). There is no world or custom GeoJSON map.
- **3D and many series types.** There is no 3D, candlestick, graph or force layout, tree, pictorial bar or custom series. Other types, such as `waffle`, `ridgeline` and `beeswarm`, have no ECharts counterpart; the full list is in the README.
- **Pie as a type.** A one-level sunburst, a waffle or a treemap stands in for it. `roseType` has no counterpart.
- **Precomputed boxplot summaries.** The boxplot takes raw rows, not five-number summaries.
- **Component composition.** ECharts lets you place several grids, axes and series types in one option. A mayaCharts spec is one chart. Several charts on one page are several elements, which can be linked through events (`maya-select`, then set `selected` on another).
- **A plugin and extension API.** New chart types are built into the library or its modules.
- **Line interpolation.** The spec has no `smooth` or `step` option.
- **Time zones.** Time axes are UTC.

The full list of deliberate exclusions and known limits is in [NON-FEATURES.md](../NON-FEATURES.md). The spec reference is in the [README](../README.md#the-spec) and on the [docs page](https://bbekshr.github.io/mayacharts/docs.html).
