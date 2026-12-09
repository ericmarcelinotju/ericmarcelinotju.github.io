<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { profile } from '../data/resume'
import { caseStudies, findCaseStudy } from '../data/caseStudies'
import CaseDiagram from '../components/CaseDiagram.vue'
import DetailPager from '../components/DetailPager.vue'

const route = useRoute()
const study = computed(() => findCaseStudy(String(route.params.slug)))

// Adjacent case studies for the prev/next pager (no wrap-around at the ends).
const index = computed(() =>
  caseStudies.findIndex((c) => c.slug === study.value?.slug),
)
const prev = computed(() =>
  index.value > 0 ? caseStudies[index.value - 1] : undefined,
)
const next = computed(() =>
  index.value >= 0 && index.value < caseStudies.length - 1
    ? caseStudies[index.value + 1]
    : undefined,
)

const link = (s?: { title: string; slug: string }) =>
  s && { name: s.title, to: { name: 'case-study', params: { slug: s.slug } } }

watchEffect(() => {
  document.title = study.value
    ? `${study.value.title} — ${profile.name}`
    : `Not found — ${profile.name}`
})
</script>

<template>
  <main class="container study">
    <router-link class="study__back" :to="{ path: '/', hash: '#case-studies' }">
      ← Back to case studies
    </router-link>

    <template v-if="study">
      <header class="study__header">
        <p class="study__kicker">Case study</p>
        <h1 class="study__title">{{ study.title }}</h1>
        <p class="study__summary">{{ study.summary }}</p>
        <p v-if="study.context" class="study__context">{{ study.context }}</p>
        <ul class="study__tags">
          <li v-for="t in study.tags" :key="t">{{ t }}</li>
        </ul>
      </header>

      <CaseDiagram class="study__diagram" :kind="study.diagram" large />

      <section class="study__part">
        <h2 class="study__subtitle">The problem</h2>
        <p class="study__text">{{ study.problem }}</p>
      </section>

      <section class="study__part">
        <h2 class="study__subtitle">The design</h2>
        <p v-for="(p, i) in study.approach" :key="i" class="study__text">{{ p }}</p>
      </section>

      <section class="study__part">
        <h2 class="study__subtitle">Key decisions</h2>
        <dl class="study__decisions">
          <div v-for="d in study.decisions" :key="d.title" class="study__decision">
            <dt>{{ d.title }}</dt>
            <dd>{{ d.body }}</dd>
          </div>
        </dl>
      </section>

      <section class="study__part">
        <h2 class="study__subtitle">What it changed</h2>
        <ul class="study__outcomes">
          <li v-for="(o, i) in study.outcomes" :key="i">{{ o }}</li>
        </ul>
      </section>

      <DetailPager label="case study" :prev="link(prev)" :next="link(next)" />
    </template>

    <div v-else class="study__notfound">
      <h1>Case study not found</h1>
      <p>That case study page doesn’t exist.</p>
      <router-link :to="{ path: '/', hash: '#case-studies' }">
        ← Back to case studies
      </router-link>
    </div>
  </main>
</template>

<style scoped>
.study {
  padding-top: 96px;
  padding-bottom: 72px;
  min-height: 70vh;
}

.study__back {
  display: inline-block;
  font-size: 0.9rem;
  font-weight: 500;
  margin-bottom: 28px;
}

.study__header {
  margin-bottom: 32px;
}

.study__kicker {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  letter-spacing: 0.04em;
  color: var(--accent);
  margin-bottom: 10px;
}

.study__title {
  font-size: clamp(2rem, 5vw, 2.8rem);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.08;
}

.study__summary {
  margin-top: 14px;
  max-width: 60ch;
  font-size: 1.1rem;
  color: var(--text-muted);
}

.study__context {
  margin-top: 8px;
  font-weight: 600;
}

.study__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  list-style: none;
  margin-top: 18px;
}

.study__tags li {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  padding: 3px 9px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--highlight-tint);
  color: var(--text-muted);
}

.study__diagram {
  margin-bottom: 16px;
}

.study__part {
  padding-top: 36px;
  max-width: 70ch;
}

.study__subtitle {
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  margin-bottom: 14px;
}

.study__text + .study__text {
  margin-top: 14px;
}

.study__decisions {
  display: grid;
  gap: 18px;
}

.study__decision {
  padding-left: 18px;
  border-left: 2px solid var(--accent);
}

.study__decision dt {
  font-weight: 700;
}

.study__decision dd {
  margin-top: 4px;
  color: var(--text-muted);
}

.study__outcomes {
  list-style: none;
  display: grid;
  gap: 10px;
}

.study__outcomes li {
  position: relative;
  padding-left: 20px;
}

.study__outcomes li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.65em;
  width: 11px;
  height: 2px;
  border-radius: 2px;
  background: var(--accent);
}

.study__notfound {
  padding: 40px 0;
  display: grid;
  gap: 10px;
}
</style>
