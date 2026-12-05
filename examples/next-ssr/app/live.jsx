"use client";
import { useState } from "react";
import "mayacharts/element";

export function Live() {
  const [k, setK] = useState(1);
  const spec = {
    type: "bar",
    select: true,
    x: "month",
    y: "revenue",
    data: ["Jan", "Feb", "Mar", "Apr"].map((month, i) => ({
      month,
      revenue: 10 + ((i * 7 * k) % 23),
    })),
  };
  return (
    <>
      <button onClick={() => setK(k + 1)}>New data</button>
      {/* A JSON string works on the server (it becomes an attribute) and under React 19 in the browser. */}
      <maya-chart spec={JSON.stringify(spec)} onmaya-select={(e) => console.log(e.detail)} />
    </>
  );
}
