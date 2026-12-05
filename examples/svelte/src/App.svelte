<script>
  import "mayacharts/element";

  let k = $state(1);
  let spec = $derived({
    type: "bar",
    select: true,
    x: "month",
    y: "revenue",
    data: ["Jan", "Feb", "Mar", "Apr"].map((month, i) => ({
      month,
      revenue: 10 + ((i * 7 * k) % 23),
    })),
  });
</script>

<button onclick={() => k++}>New data</button>
<maya-chart {spec} onmaya-select={(e) => console.log(e.detail)}></maya-chart>
