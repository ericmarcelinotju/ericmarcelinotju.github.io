<script setup lang="ts">
import TheHeader from './components/TheHeader.vue'
import TheFooter from './components/TheFooter.vue'
import ScrollProgress from './components/ScrollProgress.vue'
</script>

<template>
  <ScrollProgress />
  <TheHeader />
  <router-view />
  <TheFooter />
</template>
