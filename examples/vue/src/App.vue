<script setup>
import { ref, computed } from "vue";
import "mayacharts/element";

const k = ref(1);
const spec = computed(() => ({
  type: "bar",
  select: true,
  x: "month",
  y: "revenue",
  data: ["Jan", "Feb", "Mar", "Apr"].map((month, i) => ({
    month,
    revenue: 10 + ((i * 7 * k.value) % 23),
  })),
}));
const handle = (e) => console.log(e.detail);
</script>

<template>
  <button @click="k++">New data</button>
  <maya-chart :spec.prop="spec" @maya-select="handle" />
</template>
