import { useState } from "react";
import { createRoot } from "react-dom/client";
import "mayacharts/element";
import "./app.css";

const rows = (k) =>
  ["Jan", "Feb", "Mar", "Apr"].map((month, i) => ({ month, revenue: 10 + ((i * 7 * k) % 23) }));

function App() {
  const [k, setK] = useState(1);
  const spec = { type: "bar", x: "month", y: "revenue", select: true, data: rows(k) };
  return (
    <>
      <button onClick={() => setK(k + 1)}>New data</button>
      {/* React 19 sets a property when the element has one, so pass the spec as a JSON string. */}
      <maya-chart spec={JSON.stringify(spec)} onmaya-select={(e) => console.log(e.detail)} />
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
