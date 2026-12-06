import { render, renderShell } from "mayacharts";
import { Live } from "./live";

const spec = {
  type: "bar",
  x: "month",
  y: "revenue",
  data: [
    { month: "Jan", revenue: 12 },
    { month: "Feb", revenue: 19 },
    { month: "Mar", revenue: 15 },
  ],
};

// A server component: the first two charts below are in the HTML the server sends.
export default function Page() {
  return (
    <main>
      <h2>renderShell: in the first HTML, hydrated by the element</h2>
      <div dangerouslySetInnerHTML={{ __html: renderShell(spec, { width: 640, height: 300 }) }} />

      <h2>render with an id: static inline SVG, no JavaScript</h2>
      <div
        dangerouslySetInnerHTML={{ __html: render(spec, { id: "sales", width: 640, height: 300 }) }}
      />

      <h2>Client component: a button updates the data</h2>
      <Live />
    </main>
  );
}
