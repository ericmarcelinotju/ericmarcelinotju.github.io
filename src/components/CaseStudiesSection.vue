<script setup lang="ts">
import { caseStudies } from '../data/caseStudies'
import CaseDiagram from './CaseDiagram.vue'
</script>

<template>
  <section id="case-studies" class="section">
    <div class="container" v-reveal>
      <h2 class="section__title">Case studies</h2>
      <p class="section__lead">
        How I designed three systems that other teams build on, and why.
      </p>
      <ol class="cases">
        <li v-for="study in caseStudies" :key="study.slug">
          <router-link
            class="case"
            :to="{ name: 'case-study', params: { slug: study.slug } }"
          >
            <div class="case__body">
              <h3 class="case__title">{{ study.title }}</h3>
              <p class="case__summary">{{ study.summary }}</p>
              <ul class="case__tags">
                <li v-for="t in study.tags" :key="t">{{ t }}</li>
              </ul>
              <span class="case__more">Read the case study →</span>
            </div>
            <CaseDiagram class="case__diagram" :kind="study.diagram" />
          </router-link>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.cases {
  list-style: none;
  display: grid;
  gap: 18px;
  margin-top: 40px;
}

.case {
  display: grid;
  grid-template-columns: 1fr 1.05fr;
  gap: 32px;
  align-items: center;
  padding: 28px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.case:hover {
  transform: translateY(-2px);
  border-color: var(--accent);
  box-shadow: var(--shadow-lift);
}

.case:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

.case__title {
  font-size: clamp(1.25rem, 2.4vw, 1.5rem);
  font-weight: 700;
  letter-spacing: -0.02em;
}

.case__summary {
  margin-top: 10px;
  color: var(--text-muted);
  max-width: 46ch;
}

.case__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  list-style: none;
  margin-top: 18px;
}

.case__tags li {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  padding: 3px 9px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--highlight-tint);
  color: var(--text-muted);
}

.case__more {
  display: inline-block;
  margin-top: 20px;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--accent);
  transition: transform 0.2s ease;
}

.case:hover .case__more {
  transform: translateX(3px);
}

@media (max-width: 820px) {
  .case {
    grid-template-columns: 1fr;
    gap: 22px;
    padding: 22px;
  }
}
</style>
