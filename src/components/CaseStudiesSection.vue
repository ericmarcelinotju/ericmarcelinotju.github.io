<script setup lang="ts">
import { computed, ref } from 'vue'
import { caseStudies } from '../data/caseStudies'
import CaseDiagram from './CaseDiagram.vue'

// A 3D carousel: the active case study faces the reader, its neighbours turn
// away on either side, and the rest wait behind. Arrows, dots, the keyboard
// and a click-and-drag or swipe all move it; clicking a side card brings that card forward.
const count = caseStudies.length
const active = ref(0)

// How far the cards are being dragged, in cards: 0.5 means half a card
// toward the next one. It stays 0 unless a drag is in progress.
const drag = ref(0)
const dragging = ref(false)

// Signed distance from the front position, so the ring wraps. While
// dragging the distance is fractional and the cards follow the pointer.
function offsetFor(i: number, at: number, dragBy = 0) {
  let d = i - at - dragBy
  if (d > count / 2) d -= count
  if (d < -count / 2) d += count
  return d
}

// When the ring wraps, a hidden card behind the stack can change sides (from
// far right to the left, say). Sliding it across would sweep it through the
// other cards, so it first jumps, unseen and without a transition, to the far
// end of the side it is entering from, and only then slides in.
const warp = ref<Record<number, number>>({})

function go(i: number) {
  const target = ((i % count) + count) % count // wrap around both ways
  const jumps: Record<number, number> = {}
  for (let k = 0; k < count; k++) {
    const before = offsetFor(k, active.value, drag.value)
    const after = offsetFor(k, target)
    if (before !== 0 && after !== 0 && Math.sign(before) !== Math.sign(after)) {
      jumps[k] = Math.sign(after) * Math.max(2, Math.abs(before))
    }
  }
  if (Object.keys(jumps).length === 0) {
    active.value = target
    return
  }
  warp.value = jumps
  // Two frames: one to paint the jump, then move with transitions back on.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      warp.value = {}
      active.value = target
    }),
  )
}
const next = () => go(active.value + 1)
const prev = () => go(active.value - 1)

function offsetOf(i: number) {
  return warp.value[i] ?? offsetFor(i, active.value, drag.value)
}

const cards = computed(() =>
  caseStudies.map((study, i) => {
    const offset = offsetOf(i)
    const abs = Math.abs(offset)
    const rounded = Math.round(abs)
    // Cards stay opaque so they never show through each other; side cards
    // are dimmed by an overlay instead, and fade out only on the way behind.
    const opacity = abs <= 1 ? 1 : Math.max(0, 2 - abs)
    return {
      study,
      i,
      offset,
      isActive: i === active.value,
      isVisible: rounded <= 1,
      isWarping: i in warp.value,
      style: {
        '--offset': offset,
        '--abs': abs,
        '--dim': Math.min(abs, 1) * 0.45,
        opacity,
        zIndex: Math.round((count - abs) * 10),
      },
    }
  }),
)

const current = computed(() => caseStudies[active.value])

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') {
    e.preventDefault()
    next()
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    prev()
  }
}

// Click and drag (or swipe) sideways to turn the carousel. The cards follow
// the pointer; on release it settles on the nearest card, or moves one card
// for a short, deliberate flick. A press that never moves stays a click.
const stage = ref<HTMLElement | null>(null)
let startX: number | null = null
let startY = 0
let cardWidth = 1
let suppressClick = false

function onPointerDown(e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if ((e.target as HTMLElement).closest('.carousel__controls')) return
  startX = e.clientX
  startY = e.clientY
  const front = stage.value?.querySelector<HTMLElement>('.case.is-active')
  // One step turns the ring by a sixth, moving the next card about three
  // quarters of a card width into the centre.
  cardWidth = (front?.offsetWidth ?? 500) * 0.75
}

function onPointerMove(e: PointerEvent) {
  if (startX === null) return
  const dx = e.clientX - startX
  const dy = e.clientY - startY
  if (!dragging.value) {
    if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return
    dragging.value = true
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const limit = count - 1
  drag.value = Math.max(-limit, Math.min(limit, -dx / cardWidth))
}

function endDrag() {
  startX = null
  if (!dragging.value) return
  let steps = Math.round(drag.value)
  if (steps === 0 && Math.abs(drag.value) > 0.15) steps = Math.sign(drag.value)
  dragging.value = false
  drag.value = 0
  go(active.value + steps)
  suppressClick = true // the click that ends a drag must not open a card
}

function onClickCapture(e: MouseEvent) {
  if (!suppressClick) return
  suppressClick = false
  e.preventDefault()
  e.stopPropagation()
}
</script>

<template>
  <section id="case-studies" class="section">
    <div class="container">
      <h2 class="section__title">Case studies</h2>
      <p class="section__lead">
        Systems I designed that other teams build on, and why.
      </p>
    </div>

    <div
      class="carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Case studies"
      @keydown="onKey"
      :class="{ 'is-dragging': dragging }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="endDrag"
      @pointercancel="endDrag"
      @click.capture="onClickCapture"
      @dragstart.prevent
    >
      <div ref="stage" class="carousel__stage">
        <article
          v-for="c in cards"
          :key="c.study.slug"
          class="case"
          :class="{
            'is-active': c.isActive,
            'is-side': !c.isActive && c.isVisible,
            'is-back': !c.isVisible,
            'is-warping': c.isWarping,
          }"
          :style="c.style"
          role="group"
          aria-roledescription="slide"
          :aria-label="`${c.i + 1} of ${count}: ${c.study.title}`"
          :aria-hidden="c.isActive ? undefined : 'true'"
          @click="!c.isActive && go(c.i)"
        >
          <CaseDiagram class="case__diagram" :kind="c.study.diagram" />
          <div class="case__body">
            <h3 class="case__title">
              <router-link
                class="case__link"
                :to="{ name: 'case-study', params: { slug: c.study.slug } }"
                :tabindex="c.isActive ? undefined : -1"
              >
                {{ c.study.title }}
              </router-link>
            </h3>
            <p class="case__summary">{{ c.study.summary }}</p>
            <ul class="case__tags">
              <li v-for="t in c.study.tags" :key="t">{{ t }}</li>
            </ul>
            <span class="case__more" aria-hidden="true">Read the case study →</span>
          </div>
        </article>
      </div>

      <div class="carousel__controls">
        <button type="button" class="carousel__arrow" aria-label="Previous case study" @click="prev">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <div class="carousel__dots">
          <button
            v-for="(s, i) in caseStudies"
            :key="s.slug"
            type="button"
            class="carousel__dot"
            :class="{ 'is-active': active === i }"
            :aria-label="`Show ${s.title}`"
            :aria-current="active === i ? 'true' : undefined"
            @click="go(i)"
          />
        </div>
        <button type="button" class="carousel__arrow" aria-label="Next case study" @click="next">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>

      <p class="sr-only" aria-live="polite">
        Case study {{ active + 1 }} of {{ count }}: {{ current.title }}
      </p>
    </div>
  </section>
</template>

<style scoped>
/* The cards sit on the faces of a hexagonal ring that turns a sixth per
   card. The ring's radius is the hexagon's apothem (card width x sqrt(3)/2)
   plus a small gap, so the cards' rounded corners give a rounded hexagon.
   The outer box clips sideways so the ring never widens the page. */
.carousel {
  --card-w: min(560px, calc(100vw - 48px));
  --ring-r: calc(var(--card-w) * 0.866 + 14px);
  margin-top: 40px;
  overflow-x: clip;
  padding: 12px 0 4px;
  touch-action: pan-y;
  cursor: grab;
}

.carousel.is-dragging {
  cursor: grabbing;
  user-select: none;
}

/* The cards follow the pointer exactly while dragged, then ease into place. */
.carousel.is-dragging .case {
  transition: none;
}

.carousel.is-dragging .case,
.carousel.is-dragging .case__link {
  cursor: grabbing;
}

.carousel__stage {
  display: grid;
  perspective: 1600px;
  perspective-origin: 50% 40%;
  /* No preserve-3d: each card is drawn flat and stacked by z-index, so cards
     passing each other mid-move never cut through one another in 3D. */
  max-width: var(--max-width);
  margin: 0 auto;
  padding: 0 24px;
}

/* Every card sits in the same grid cell, so the stage is as tall as the
   tallest card, and each is moved into place from the centre. */
.case {
  grid-area: 1 / 1;
  justify-self: center;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 22px;
  width: var(--card-w);
  padding: 22px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow);
  transform: translateZ(calc(var(--ring-r) * -1)) rotateY(calc(var(--offset) * 60deg))
    translateZ(var(--ring-r));
  transition: transform 0.7s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.5s ease,
    filter 0.5s ease, border-color 0.2s ease, box-shadow 0.2s ease;
  backface-visibility: hidden;
}

/* Dims cards away from the front. */
.case::after {
  content: '';
  position: absolute;
  inset: -1px;
  border-radius: var(--radius);
  background: var(--bg);
  opacity: var(--dim);
  pointer-events: none;
  transition: opacity 0.5s ease;
}

.case.is-warping,
.case.is-warping::after,
.carousel.is-dragging .case::after {
  transition: none;
}

.case.is-side {
  cursor: pointer;
}

.case.is-side:hover::after {
  opacity: 0.25;
}

.case.is-back {
  pointer-events: none;
}

.case.is-side .case__link {
  pointer-events: none;
}

.carousel:not(.is-dragging) .case.is-active:hover,
.case.is-active:focus-within {
  border-color: var(--accent);
  box-shadow: var(--shadow-lift);
}

/* The title link covers the whole active card. */
.case__link {
  color: inherit;
}

.case__link::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: var(--radius);
}

.case__link:focus-visible {
  outline: none;
}

.case__link:focus-visible::after {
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

.case.is-active:hover .case__more {
  transform: translateX(3px);
}

.carousel__controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  margin-top: 28px;
}

.carousel__arrow {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.carousel__arrow svg {
  width: 20px;
  height: 20px;
}

.carousel__arrow:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.carousel__arrow:active {
  transform: scale(0.94);
}

.carousel__dots {
  display: flex;
  gap: 4px;
}

/* 24px hit area around an 8px dot. */
.carousel__dot {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.carousel__dot::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--border-strong);
  transition: width 0.3s ease, background 0.3s ease;
}

.carousel__dot.is-active::before {
  width: 22px;
  background: var(--accent);
}

.carousel__arrow:focus-visible,
.carousel__dot:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

@media (max-width: 560px) {
  .carousel {
    --card-w: calc(100vw - 64px);
  }

  .carousel__stage {
    padding: 0 32px;
  }

  .case {
    padding: 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .case {
    transition: none;
  }
}
</style>
