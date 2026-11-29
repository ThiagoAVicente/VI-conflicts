<!-- Slide number on every slide except the cover -->
<template>
  <div
    v-if="$nav.currentPage > 1"
    class="absolute bottom-3 right-4 text-xs px-2 py-0.5 rounded bg-white/80 text-gray-600"
  >
    {{ $nav.currentPage }} / {{ $nav.total }}
  </div>
</template>
