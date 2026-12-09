<script setup lang="ts">
import { experience, companySlug, companyLogo } from '../data/resume'
import CompanyLogo from './CompanyLogo.vue'
</script>

<template>
  <section id="experience" class="section">
    <div class="container">
      <h2 class="section__title">Experience</h2>
      <ol class="timeline">
        <li
          v-for="job in experience"
          :key="job.company + job.period"
          class="timeline__item"
        >
          <span class="timeline__period">{{ job.period }}</span>
          <router-link
            class="timeline__card"
            :to="{ name: 'company', params: { slug: companySlug(job.company) } }"
            :aria-label="`${job.role} at ${job.alias ?? job.company}, view details`"
          >
            <h3 class="timeline__role">{{ job.role }}</h3>
            <p class="timeline__company">
              <CompanyLogo
                :name="job.company"
                :logo="companyLogo(companySlug(job.company))"
                :size="36"
              />
              <span class="timeline__companyname">{{ job.alias ?? job.company }}</span>
              <span v-if="job.location" class="timeline__location"> · {{ job.location }}</span>
            </p>
            <p class="timeline__summary">{{ job.summary }}</p>
            <span class="timeline__details">View details →</span>
          </router-link>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
/* One column: the date on the left, a spine with a dot, the card on the right.
   On narrow screens the date moves above the card. */
.timeline {
  --date-w: 172px;
  --gap: 56px;
  position: relative;
  list-style: none;
  margin-top: 48px;
}

.timeline::before {
  content: '';
  position: absolute;
  top: 6px;
  bottom: 6px;
  left: calc(var(--date-w) + var(--gap) / 2 - 1px);
  width: 2px;
  background: var(--border);
}

.timeline__item {
  position: relative;
  display: grid;
  grid-template-columns: var(--date-w) 1fr;
  column-gap: var(--gap);
  padding-bottom: 24px;
}

.timeline__item:last-child {
  padding-bottom: 0;
}

.timeline__item::before {
  content: '';
  position: absolute;
  top: 22px;
  left: calc(var(--date-w) + var(--gap) / 2 - 7px);
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 4px var(--accent-ring);
  z-index: 1;
}

.timeline__period {
  padding-top: 20px;
  font-family: var(--font-mono);
  font-size: 0.88rem;
  line-height: 1.3;
  color: var(--text-muted);
}

.timeline__card {
  display: block;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px 22px;
  color: var(--text);
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.timeline__card:hover {
  color: var(--text);
  border-color: var(--accent);
  box-shadow: var(--shadow-lift);
  transform: translateY(-2px);
}

.timeline__role {
  font-size: 1.12rem;
  font-weight: 700;
  line-height: 1.3;
}

.timeline__company {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 9px;
  font-weight: 500;
  margin: 8px 0 14px;
}

.timeline__location {
  color: var(--text-muted);
  font-weight: 400;
}

.timeline__companyname {
  color: var(--accent);
  font-weight: 600;
}

.timeline__summary {
  color: var(--text-muted);
  font-size: 0.95rem;
  max-width: 64ch;
}

.timeline__details {
  display: inline-block;
  margin-top: 14px;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--accent);
  transition: transform 0.2s ease;
}

.timeline__card:hover .timeline__details {
  transform: translateX(3px);
}

@media (max-width: 760px) {
  .timeline::before {
    left: 6px;
  }

  .timeline__item {
    grid-template-columns: 1fr;
    padding: 0 0 28px 36px;
  }

  .timeline__item::before {
    top: 2px;
    left: 0;
  }

  .timeline__period {
    padding: 0 0 8px;
  }
}
</style>
