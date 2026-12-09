<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { profile, languages, stats } from '../data/resume'
import { caseStudies } from '../data/caseStudies'
import CaseDiagram from './CaseDiagram.vue'

// --- Pointer-follow spotlight + parallax -------------------------------------
// The glow is moved with transform (GPU) and eased toward the cursor for a
// trailing feel. Pointer position is written straight to CSS variables on the
// DOM node — never through Vue reactivity — so mousemove never re-renders.
const heroEl = ref<HTMLElement | null>(null)
let cleanup: (() => void) | null = null

onMounted(() => {
  const el = heroEl.value
  if (!el) return

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const finePointer = window.matchMedia('(pointer: fine)').matches
  if (reduce || !finePointer) return

  let rect = el.getBoundingClientRect()
  let targetX = rect.width / 2
  let targetY = rect.height / 2
  let curX = targetX
  let curY = targetY
  let raf = 0

  const tick = () => {
    curX += (targetX - curX) * 0.14
    curY += (targetY - curY) * 0.14
    el.style.setProperty('--gx', `${curX}px`)
    el.style.setProperty('--gy', `${curY}px`)
    // Parallax: -1..1 from center, applied subtly to the portrait panel.
    el.style.setProperty('--px', `${(curX / rect.width - 0.5) * 2}`)
    el.style.setProperty('--py', `${(curY / rect.height - 0.5) * 2}`)
    if (Math.abs(targetX - curX) > 0.4 || Math.abs(targetY - curY) > 0.4) {
      raf = requestAnimationFrame(tick)
    } else {
      raf = 0
    }
  }

  const onMove = (e: PointerEvent) => {
    rect = el.getBoundingClientRect()
    targetX = e.clientX - rect.left
    targetY = e.clientY - rect.top
    if (!raf) raf = requestAnimationFrame(tick)
  }
  const onEnter = () => el.classList.add('hero--active')
  const onLeave = () => {
    el.classList.remove('hero--active')
    rect = el.getBoundingClientRect()
    targetX = rect.width / 2
    targetY = rect.height / 2
    if (!raf) raf = requestAnimationFrame(tick)
  }

  el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerenter', onEnter)
  el.addEventListener('pointerleave', onLeave)

  cleanup = () => {
    el.removeEventListener('pointermove', onMove)
    el.removeEventListener('pointerenter', onEnter)
    el.removeEventListener('pointerleave', onLeave)
    if (raf) cancelAnimationFrame(raf)
  }
})

onUnmounted(() => cleanup?.())

// Auto-detect an optional portrait. Drop a file at one of:
//   src/assets/portrait.jpg | .jpeg | .png | .webp
// and the hero upgrades from the monogram placeholder to the photo. No code
// change needed (mirrors the company-logo auto-detect in resume.ts).
const portraitFiles = import.meta.glob(
  '../assets/portrait.{jpg,jpeg,png,webp}',
  { eager: true, import: 'default' },
) as Record<string, string>
const portrait = Object.values(portraitFiles)[0]

// Without a portrait, the hero shows the first case study's diagram instead.
const featured = caseStudies[0]
</script>

<template>
  <section id="top" class="hero" ref="heroEl">
    <div class="hero__spotlight" aria-hidden="true"></div>
    <div class="container hero__inner" id="about">
      <div class="hero__content">
        <p class="hero__eyebrow">{{ profile.title }} · {{ profile.location }}</p>
        <h1 class="hero__name">{{ profile.name }}</h1>
        <p class="hero__tagline">{{ profile.tagline }}</p>

        <div class="hero__actions">
          <a class="btn btn--primary" :href="`mailto:${profile.email}`">
            Get in touch
          </a>
          <a
            class="btn btn--ghost"
            :href="profile.links.github"
            target="_blank"
            rel="noopener"
          >
            GitHub
          </a>
          <a
            class="btn btn--ghost"
            :href="profile.links.linkedin"
            target="_blank"
            rel="noopener"
          >
            LinkedIn
          </a>
        </div>

        <dl class="hero__stats">
          <div v-for="stat in stats" :key="stat.label" class="hero__stat">
            <dt class="hero__stat-value">{{ stat.value }}</dt>
            <dd class="hero__stat-label">{{ stat.label }}</dd>
          </div>
        </dl>

        <ul class="hero__meta">
          <li>
            <span>Email</span>
            <a :href="`mailto:${profile.email}`">{{ profile.email }}</a>
          </li>
          <li v-for="lang in languages" :key="lang.name">
            <span>{{ lang.name }}</span>{{ lang.level }}
          </li>
        </ul>
      </div>

      <div class="hero__visual">
        <img
          v-if="portrait"
          class="hero__portrait"
          :src="portrait"
          :alt="profile.name"
        />
        <router-link
          v-else
          class="hero__case"
          :to="{ name: 'case-study', params: { slug: featured.slug } }"
        >
          <CaseDiagram :kind="featured.diagram" />
          <span class="hero__case-kicker">Case study</span>
          <span class="hero__case-title">{{ featured.title }} →</span>
        </router-link>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  min-height: 100svh;
  background: radial-gradient(
      1100px 560px at 85% -15%,
      var(--hero-glow-1),
      transparent 60%
    ),
    radial-gradient(820px 460px at -10% 0%, var(--hero-glow-2), transparent 55%),
    radial-gradient(720px 520px at 20% 115%, var(--hero-glow-3), transparent 60%);
}

/* Cursor-following glow. A fixed-size circle moved with transform (GPU), so
   it never repaints; eased toward the pointer in JS for a trailing feel. */
.hero__spotlight {
  position: absolute;
  top: 0;
  left: 0;
  width: 640px;
  height: 640px;
  margin: -320px 0 0 -320px;
  border-radius: 50%;
  pointer-events: none;
  z-index: 0;
  opacity: 0;
  background: radial-gradient(circle, var(--hero-spot), transparent 62%);
  transform: translate3d(var(--gx, 0), var(--gy, 0), 0);
  transition: opacity 0.45s ease;
  will-change: transform, opacity;
}

.hero--active .hero__spotlight {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .hero__spotlight {
    display: none;
  }
  .hero__visual {
    transform: none;
  }
}

.hero__inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 56px;
  align-items: center;
  padding: 112px 24px 96px;
}

.hero__eyebrow {
  font-family: var(--font-mono);
  color: var(--accent);
  font-size: 0.84rem;
  letter-spacing: 0.02em;
  margin-bottom: 14px;
}

.hero__name {
  font-size: clamp(2.6rem, 6vw, 4.2rem);
  font-weight: 800;
  letter-spacing: -0.035em;
  line-height: 1.02;
  margin-bottom: 22px;
}

.hero__tagline {
  max-width: 52ch;
  color: var(--text-muted);
  font-size: 1.12rem;
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 32px 0 40px;
}

.btn {
  padding: 12px 24px;
  border-radius: 50px;
  font-weight: 600;
  font-size: 0.95rem;
  border: 1px solid transparent;
  transition: transform 0.18s ease, background 0.2s ease, border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.btn:hover {
  transform: translateY(-2px);
}

.btn:active {
  transform: translateY(0) scale(0.985);
}

.btn--primary {
  background: var(--action);
  color: #fff;
  box-shadow: 0 8px 20px var(--accent-ring);
}

.btn--primary:hover {
  background: var(--action-strong);
  color: #fff;
  box-shadow: var(--shadow-lift);
}

.btn--ghost {
  border-color: var(--border-strong);
  color: var(--text);
  background: var(--surface);
}

.btn--ghost:hover {
  border-color: var(--accent);
  color: var(--accent);
}

/* Credibility strip — headline metrics that back up the tagline. */
.hero__stats {
  display: grid;
  grid-template-columns: repeat(4, auto);
  gap: 28px 40px;
  margin-bottom: 36px;
}

.hero__stat {
  position: relative;
  padding-left: 18px;
}

.hero__stat::before {
  content: '';
  position: absolute;
  left: 0;
  top: 4px;
  bottom: 4px;
  width: 2px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--accent), var(--highlight));
}

.hero__stat-value {
  font-size: clamp(1.5rem, 3.2vw, 1.9rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
  color: var(--text);
}

.hero__stat-label {
  margin-top: 6px;
  font-size: 0.78rem;
  color: var(--text-muted);
  line-height: 1.3;
}

.hero__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 36px;
  list-style: none;
  padding-top: 28px;
  border-top: 1px solid var(--border);
}

.hero__meta li {
  display: flex;
  flex-direction: column;
  font-size: 0.96rem;
  color: var(--text);
}

.hero__meta span {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  letter-spacing: 0.03em;
  color: var(--text-faint);
  margin-bottom: 4px;
}

/* Right column: portrait, or a branded monogram panel until one is added. */
.hero__visual {
  justify-self: end;
  width: 100%;
  max-width: 440px;
  /* Subtle parallax driven by the same pointer loop (px/py are -1..1). */
  transform: translate3d(calc(var(--px, 0) * 7px), calc(var(--py, 0) * 7px), 0);
  will-change: transform;
}

.hero__portrait {
  width: 100%;
  aspect-ratio: 4 / 5;
  object-fit: cover;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-lift);
}

.hero__case {
  display: block;
  padding: 14px 14px 20px;
  border-radius: calc(var(--radius) + 4px);
  border: 1px solid var(--border);
  background: var(--surface);
  box-shadow: var(--shadow-lift);
  color: var(--text);
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.hero__case:hover {
  transform: translateY(-2px);
  border-color: var(--accent);
  color: var(--text);
}

.hero__case-kicker {
  display: block;
  margin: 16px 6px 2px;
  font-family: var(--font-mono);
  font-size: 0.76rem;
  letter-spacing: 0.04em;
  color: var(--accent);
}

.hero__case-title {
  display: block;
  margin: 0 6px;
  font-size: 1.1rem;
  font-weight: 700;
}

@media (max-width: 820px) {
  .hero {
    min-height: 0;
  }

  .hero__inner {
    grid-template-columns: 1fr;
    gap: 40px;
    padding: 96px 24px 72px;
  }

  /* Photo follows the copy on mobile so the value prop leads. */
  .hero__visual {
    order: 2;
    justify-self: start;
    max-width: 440px;
  }
}

@media (max-width: 480px) {
  .hero__actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }

  .hero__actions .btn {
    text-align: center;
  }

  .hero__actions .btn--primary {
    grid-column: 1 / -1;
  }

  .hero__meta a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }

  .hero__stats {
    grid-template-columns: repeat(2, 1fr);
    gap: 22px 24px;
  }
}
</style>
