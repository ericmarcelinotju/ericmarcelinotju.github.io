<script setup lang="ts">
import { achievements, education } from '../data/resume'
</script>

<template>
  <section id="background" class="section">
    <div class="container">
      <h2 class="section__title">Education and awards</h2>
      <div class="bg">
        <div>
          <h3 class="bg__label">Education</h3>
          <div v-for="item in education" :key="item.school" class="edu">
            <p class="edu__degree">{{ item.degree }}</p>
            <p class="edu__school">{{ item.school }} · {{ item.period }}</p>
            <p v-if="item.gpa" class="edu__gpa">GPA {{ item.gpa }}</p>
          </div>
        </div>
        <div>
          <h3 class="bg__label">Awards</h3>
          <ul class="awards">
            <li v-for="item in achievements" :key="item.name" class="award">
              <p class="award__name">{{ item.name }}</p>
              <p class="award__desc">{{ item.description }}</p>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.bg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 32px 56px;
  margin-top: 36px;
}

.bg__label {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--text-muted);
  margin-bottom: 14px;
}

.edu,
.award {
  padding: 4px 0 4px 20px;
  border-left: 3px solid var(--accent);
}

.edu__degree,
.award__name {
  font-size: 1.12rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.edu__school,
.award__desc {
  margin-top: 4px;
  color: var(--text-muted);
}

.edu__gpa {
  display: inline-block;
  margin-top: 10px;
  padding: 2px 10px;
  border-radius: var(--radius-sm);
  background: var(--highlight);
  color: var(--twilight-indigo);
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 600;
}

.awards {
  list-style: none;
  display: grid;
  gap: 20px;
}

@media (max-width: 760px) {
  .bg {
    grid-template-columns: 1fr;
  }
}
</style>
