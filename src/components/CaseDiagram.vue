<script setup lang="ts">
import { computed } from 'vue'
import type { CaseDiagramKind } from '../data/resume.types'

// Isometric architecture scenes for the case studies, drawn in SVG with the
// site's colour tokens so they follow the light and dark themes. Each scene
// is a set of blocks on a floor, joined by tracks that small packets travel
// along. Under reduced motion the packets are hidden and nothing floats.
const props = withDefaults(defineProps<{ kind: CaseDiagramKind; large?: boolean }>(), {
  large: false,
})

type Tone = 'core' | 'node' | 'accent'

interface Block {
  shape: 'box' | 'cyl'
  /** Footprint origin and size, in grid units. */
  x: number
  y: number
  w: number
  d: number
  /** Height, and how far above the floor it starts. */
  h: number
  z?: number
  tone: Tone
  label?: string
  sub?: string
  /** Bob up and down; the number is the animation delay in seconds. */
  float?: number
  /** Draw as this many stacked layers (a gateway's middleware, a database). */
  layers?: number
}

interface Link {
  from: [number, number]
  to: [number, number]
  delay: number
  /** Packets run from `to` back to `from` as well. */
  both?: boolean
}

interface Scene {
  label: string
  blocks: Block[]
  links: Link[]
}

// --- Scenes ----------------------------------------------------------------
// Flow runs along +x (down and to the right on screen); rows sit along y.

const centre = (b: Block): [number, number] => [b.x + b.w / 2, b.y + b.d / 2]

function kernelScene(): Scene {
  const core: Block = {
    shape: 'box', x: 4.2, y: 4.2, w: 3.6, d: 3.6, h: 1.4, tone: 'core',
    label: 'Kernel', sub: 'config · events · db',
  }
  const names = ['Reports', 'Notify', 'Audit', 'Client A', 'Inventory', 'Billing']
  const plugins: Block[] = names.map((label, i) => {
    const a = (i / names.length) * Math.PI * 2 - Math.PI * 0.75
    const cx = 6 + Math.cos(a) * 4.9
    const cy = 6 + Math.sin(a) * 4.9
    return {
      shape: 'box', x: cx - 0.9, y: cy - 0.9, w: 1.8, d: 1.8, h: 0.7, z: 0.5,
      tone: 'accent', label, float: i * 0.6,
    }
  })
  return {
    label: 'A kernel in the centre with six plugins docked around it, exchanging events',
    blocks: [core, ...plugins],
    links: plugins.map((p, i) => ({ from: centre(core), to: centre(p), delay: i * 0.5, both: true })),
  }
}

function rows(labels: string[], x: number, tone: Tone, shape: Block['shape'] = 'box', extra: Partial<Block> = {}): Block[] {
  return labels.map((label, i) => ({
    shape, x, y: i * 3, w: 1.8, d: 1.8, h: 0.8, tone, label, ...extra,
  }))
}

function throughScene(
  left: Block[],
  middle: Block,
  right: Block[],
  label: string,
): Scene {
  const mx = middle.x + middle.w / 2
  const links: Link[] = []
  left.forEach((b, i) => {
    const [, cy] = centre(b)
    links.push({ from: centre(b), to: [mx, left.length === 1 ? cy : cy], delay: i * 0.7 })
  })
  right.forEach((b, i) => {
    const [cx, cy] = centre(b)
    links.push({ from: [mx, cy], to: [cx, cy], delay: 1 + i * 0.7 })
  })
  return { label, blocks: [...left, middle, ...right], links }
}

function gatewayScene(): Scene {
  return throughScene(
    rows(['Web', 'Mobile', 'Partner API'], 0, 'node'),
    {
      shape: 'box', x: 5.4, y: -0.4, w: 2.6, d: 8.6, h: 1.8, tone: 'core', layers: 4,
      label: 'Gateway', sub: 'auth · limits · trace · logs',
    },
    rows(['Orders', 'Users', 'Payments'], 11.4, 'accent'),
    'Web, mobile and partner clients pass through one gateway, built from layers of middleware, to three services',
  )
}

function iamScene(): Scene {
  const employee: Block = {
    shape: 'cyl', x: 0, y: 3, w: 1.8, d: 1.8, h: 1.1, tone: 'node', label: 'Employee', sub: 'one login',
  }
  return throughScene(
    [employee],
    {
      shape: 'box', x: 5.4, y: -0.4, w: 2.6, d: 8.6, h: 1.6, tone: 'core',
      label: 'Identity', sub: 'SSO · roles · tokens',
    },
    rows(['HR', 'Finance', 'Operations'], 11.4, 'accent'),
    'An employee signs in once through the identity service, which issues tokens to three applications',
  )
}

function multidbScene(): Scene {
  return throughScene(
    rows(['a.app.io', 'b.app.io', 'c.app.io'], 0, 'node'),
    {
      shape: 'box', x: 5.4, y: -0.4, w: 2.6, d: 8.6, h: 1.4, tone: 'core',
      label: 'Tenant router', sub: 'resolve · catalog · pool',
    },
    rows(['Tenant A', 'Tenant B', 'Tenant C'], 11.4, 'accent', 'cyl', { h: 1.3, layers: 3 }),
    'Requests from three tenants pass through one tenant router, which connects each to its own database',
  )
}

const scene = computed<Scene>(() => {
  switch (props.kind) {
    case 'kernel': return kernelScene()
    case 'gateway': return gatewayScene()
    case 'iam': return iamScene()
    default: return multidbScene()
  }
})

// --- Projection ------------------------------------------------------------
const U = 19 // pixels per grid unit
const COS = Math.cos(Math.PI / 6)
const SIN = 0.5

function iso(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * COS * U, (x + y) * SIN * U - z * U]
}
const pts = (list: [number, number][]) => list.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')

interface Face { points: string; cls: string }
interface Drawn {
  key: string
  faces: Face[]
  ellipses: { cx: number; cy: number; rx: number; ry: number; cls: string }[]
  float?: number
  depth: number
}

function boxFaces(x: number, y: number, z: number, w: number, d: number, h: number, tone: Tone): Face[] {
  const t = z + h
  return [
    // +y face (lower left on screen)
    { cls: `f-left t-${tone}`, points: pts([iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, t), iso(x, y + d, t)]) },
    // +x face (lower right on screen)
    { cls: `f-right t-${tone}`, points: pts([iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, t), iso(x + w, y, t)]) },
    { cls: `f-top t-${tone}`, points: pts([iso(x, y, t), iso(x + w, y, t), iso(x + w, y + d, t), iso(x, y + d, t)]) },
  ]
}

// An isometric circle of radius r is an ellipse sqrt(1.5) r wide, 1/sqrt(2) r tall.
function cylParts(b: Block, z: number, h: number) {
  const r = Math.min(b.w, b.d) / 2
  const [cx, cyBase] = iso(b.x + b.w / 2, b.y + b.d / 2, z)
  const rx = r * U * Math.SQRT2 * COS
  const ry = r * U * Math.SQRT2 * SIN
  const top = cyBase - h * U
  return {
    side: {
      cls: `f-left t-${b.tone}`,
      points: '',
      d: `M${cx - rx},${top} L${cx - rx},${cyBase} A${rx},${ry} 0 0 0 ${cx + rx},${cyBase} L${cx + rx},${top} Z`,
    },
    top: { cx, cy: top, rx, ry, cls: `f-top t-${b.tone}` },
  }
}

const drawn = computed(() => {
  const out: (Drawn & { paths: { d: string; cls: string }[] })[] = []
  scene.value.blocks.forEach((b, i) => {
    const z0 = b.z ?? 0
    const faces: Face[] = []
    const ellipses: Drawn['ellipses'] = []
    const paths: { d: string; cls: string }[] = []
    const layers = b.layers ?? 1
    const gap = layers > 1 ? 0.12 : 0
    const lh = (b.h - gap * (layers - 1)) / layers
    for (let l = 0; l < layers; l++) {
      const z = z0 + l * (lh + gap)
      if (b.shape === 'box') {
        faces.push(...boxFaces(b.x, b.y, z, b.w, b.d, lh, b.tone))
      } else {
        const c = cylParts(b, z, lh)
        paths.push({ d: c.side.d, cls: c.side.cls })
        ellipses.push(c.top)
      }
    }
    out.push({
      key: `b${i}`,
      faces,
      ellipses,
      paths,
      float: b.float,
      depth: b.x + b.w / 2 + b.y + b.d / 2,
    })
  })
  // Painter's order: blocks further back (smaller x + y) first.
  return out.sort((a, b) => a.depth - b.depth)
})

// Cylinders draw their layers bottom to top, sides and tops interleaved.
function cylLayers(item: { paths: { d: string; cls: string }[]; ellipses: Drawn['ellipses'] }) {
  return item.paths.map((p, i) => ({ side: p, top: item.ellipses[i] }))
}

const labels = computed(() =>
  scene.value.blocks
    .filter((b) => b.label)
    .map((b, i) => {
      const [x, y] = iso(b.x + b.w / 2, b.y + b.d / 2, (b.z ?? 0) + b.h)
      const core = b.tone === 'core'
      const lift = b.shape === 'cyl' ? Math.min(b.w, b.d) * U * 0.35 : 0
      return {
        key: `l${i}`,
        x,
        // Core labels sit in a tag centred on the block's top face; the rest
        // float above their block.
        y: core ? y + (b.sub ? 14 : 6) : y - 10 - lift,
        // Rough tag width from character counts (bold sans, then mono).
        tagW: Math.max(b.label!.length * 8.4, (b.sub?.length ?? 0) * 5.9) + 20,
        text: b.label!,
        sub: b.sub,
        core,
        float: b.float,
      }
    }),
)

const links = computed(() =>
  scene.value.links.map((l, i) => {
    const a = iso(l.from[0], l.from[1], 0.02)
    const b = iso(l.to[0], l.to[1], 0.02)
    return {
      key: `k${i}`,
      d: `M${a[0].toFixed(1)},${a[1].toFixed(1)} L${b[0].toFixed(1)},${b[1].toFixed(1)}`,
      back: `M${b[0].toFixed(1)},${b[1].toFixed(1)} L${a[0].toFixed(1)},${a[1].toFixed(1)}`,
      delay: l.delay,
      both: l.both,
    }
  }),
)

// A small cube, centred on its base, that rides along the tracks.
const packet = (() => {
  const s = 0.32
  return boxFaces(-s / 2, -s / 2, 0.05, s, s, s, 'core').map((f) => ({
    ...f,
    cls: f.cls.replace('t-core', 't-packet'),
  }))
})()

// The floor: a thin slab under everything, with a faint grid on top.
const floor = computed(() => {
  const bs = scene.value.blocks
  const minX = Math.floor(Math.min(...bs.map((b) => b.x))) - 1
  const minY = Math.floor(Math.min(...bs.map((b) => b.y))) - 1
  const maxX = Math.ceil(Math.max(...bs.map((b) => b.x + b.w))) + 1
  const maxY = Math.ceil(Math.max(...bs.map((b) => b.y + b.d))) + 1
  const faces = boxFaces(minX, minY, -0.35, maxX - minX, maxY - minY, 0.35, 'node').map((f) => ({
    ...f,
    cls: f.cls.replace('t-node', 't-floor'),
  }))
  const grid: string[] = []
  for (let x = minX + 1; x < maxX; x++) {
    const a = iso(x, minY), b = iso(x, maxY)
    grid.push(`M${a[0].toFixed(1)},${a[1].toFixed(1)}L${b[0].toFixed(1)},${b[1].toFixed(1)}`)
  }
  for (let y = minY + 1; y < maxY; y++) {
    const a = iso(minX, y), b = iso(maxX, y)
    grid.push(`M${a[0].toFixed(1)},${a[1].toFixed(1)}L${b[0].toFixed(1)},${b[1].toFixed(1)}`)
  }
  // Fit the view to everything drawn: the floor, each block's top and the
  // labels floating above the blocks.
  const points: [number, number][] = [
    iso(minX, minY), iso(maxX, minY), iso(minX, maxY), iso(maxX, maxY, -0.35),
  ]
  for (const b of bs) {
    const t = (b.z ?? 0) + b.h
    points.push(iso(b.x, b.y, t), iso(b.x + b.w, b.y, t), iso(b.x, b.y + b.d, t))
  }
  for (const l of labels.value) {
    const half = l.core ? l.tagW / 2 : 40
    points.push([l.x - half, l.y - 32], [l.x + half, l.y - 32])
  }
  const left = Math.min(...points.map((c) => c[0])) - 8
  const right = Math.max(...points.map((c) => c[0])) + 8
  const top = Math.min(...points.map((c) => c[1])) - 10
  const bottom = Math.max(...points.map((c) => c[1])) + 8
  return {
    faces,
    grid: grid.join(''),
    viewBox: `${left.toFixed(0)} ${top.toFixed(0)} ${(right - left).toFixed(0)} ${(bottom - top).toFixed(0)}`,
  }
})
</script>

<template>
  <figure class="diagram" :class="{ 'diagram--large': large }">
    <svg :viewBox="floor.viewBox" role="img" :aria-label="scene.label">
      <g class="iso-floor">
        <polygon v-for="(f, i) in floor.faces" :key="i" :class="f.cls" :points="f.points" />
        <path class="iso-grid" :d="floor.grid" />
      </g>

      <g class="iso-tracks">
        <path v-for="l in links" :key="l.key" :d="l.d" />
      </g>

      <!-- Packets ride the tracks under the blocks, so they seem to leave one
           block and slide into the next. Each starts hidden until it begins. -->
      <g class="iso-packets">
        <template v-for="l in links" :key="`p${l.key}`">
          <g opacity="0">
            <polygon v-for="(f, i) in packet" :key="i" :class="f.cls" :points="f.points" />
            <animateMotion :path="l.d" dur="2.6s" :begin="`${l.delay}s`" repeatCount="indefinite"
              calcMode="spline" keyTimes="0;1" keySplines="0.45 0 0.55 1" />
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.85;1" dur="2.6s"
              :begin="`${l.delay}s`" repeatCount="indefinite" />
          </g>
          <g v-if="l.both" opacity="0">
            <polygon v-for="(f, i) in packet" :key="i" :class="f.cls" :points="f.points" />
            <animateMotion :path="l.back" dur="2.6s" :begin="`${l.delay + 1.3}s`" repeatCount="indefinite"
              calcMode="spline" keyTimes="0;1" keySplines="0.45 0 0.55 1" />
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.85;1" dur="2.6s"
              :begin="`${l.delay + 1.3}s`" repeatCount="indefinite" />
          </g>
        </template>
      </g>

      <g
        v-for="item in drawn"
        :key="item.key"
        :class="{ 'iso-float': item.float !== undefined }"
        :style="item.float !== undefined ? { animationDelay: `${item.float}s` } : undefined"
      >
        <polygon v-for="(f, i) in item.faces" :key="i" :class="f.cls" :points="f.points" />
        <template v-for="(c, i) in cylLayers(item)" :key="`c${i}`">
          <path :class="c.side.cls" :d="c.side.d" />
          <ellipse :class="c.top.cls" :cx="c.top.cx" :cy="c.top.cy" :rx="c.top.rx" :ry="c.top.ry" />
        </template>
      </g>

      <g
        v-for="l in labels"
        :key="l.key"
        class="iso-label"
        :class="{ 'iso-float': l.float !== undefined, 'iso-label--core': l.core }"
        :style="l.float !== undefined ? { animationDelay: `${l.float}s` } : undefined"
      >
        <rect
          v-if="l.core"
          class="iso-tag"
          :x="l.x - l.tagW / 2"
          :y="l.y - (l.sub ? 30 : 18)"
          :width="l.tagW"
          :height="l.sub ? 38 : 24"
          rx="7"
        />
        <text :x="l.x" :y="l.sub ? l.y - 12 : l.y">{{ l.text }}</text>
        <text v-if="l.sub" class="iso-sub" :x="l.x" :y="l.y">{{ l.sub }}</text>
      </g>
    </svg>
  </figure>
</template>

<style scoped>
.diagram {
  margin: 0;
  padding: 10px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: radial-gradient(120% 120% at 50% 0%, var(--hero-glow-1), transparent 65%),
    var(--surface-2);
}

.diagram--large {
  padding: clamp(16px, 4vw, 40px);
}

.diagram--large svg {
  max-width: 680px;
  margin: 0 auto;
}

svg {
  display: block;
  width: 100%;
  height: auto;
  font-family: var(--font);
  overflow: visible;
}

polygon,
path,
ellipse {
  stroke-linejoin: round;
}

/* Faces: the top catches the light, the two sides step darker. */
.t-node {
  stroke: var(--border-strong);
  stroke-width: 0.75;
}
.f-top.t-node { fill: var(--surface); }
.f-left.t-node { fill: color-mix(in srgb, var(--surface) 84%, var(--twilight-indigo)); }
.f-right.t-node { fill: color-mix(in srgb, var(--surface) 72%, var(--twilight-indigo)); }

.t-accent {
  stroke: color-mix(in srgb, var(--frosted-blue) 60%, var(--twilight-indigo));
  stroke-width: 0.75;
}
.f-top.t-accent { fill: color-mix(in srgb, var(--frosted-blue) 55%, var(--surface)); }
.f-left.t-accent { fill: color-mix(in srgb, var(--frosted-blue) 70%, var(--twilight-indigo) 12%); }
.f-right.t-accent { fill: color-mix(in srgb, var(--frosted-blue) 55%, var(--twilight-indigo) 30%); }

.t-core {
  stroke: #1a4f8a;
  stroke-width: 0.75;
}
.f-top.t-core { fill: #3f88d6; }
.f-left.t-core { fill: var(--sapphire-sky); }
.f-right.t-core { fill: #1f5a9c; }

.t-packet { stroke: none; }
.f-top.t-packet { fill: var(--light-green); }
.f-left.t-packet { fill: #79cf63; }
.f-right.t-packet { fill: #5cad48; }

.t-floor { stroke: var(--border); stroke-width: 0.75; }
.f-top.t-floor { fill: color-mix(in srgb, var(--surface) 60%, transparent); }
.f-left.t-floor { fill: color-mix(in srgb, var(--surface-2) 70%, var(--twilight-indigo) 10%); }
.f-right.t-floor { fill: color-mix(in srgb, var(--surface-2) 60%, var(--twilight-indigo) 18%); }

.iso-grid {
  fill: none;
  stroke: var(--border);
  stroke-width: 0.6;
}

.iso-tracks path {
  fill: none;
  stroke: var(--accent);
  stroke-opacity: 0.45;
  stroke-width: 1.6;
  stroke-dasharray: 3 4;
  stroke-linecap: round;
}

.iso-label text {
  text-anchor: middle;
  fill: var(--text);
  font-size: 12px;
  font-weight: 600;
  paint-order: stroke;
  stroke: var(--surface-2);
  stroke-width: 3.5px;
  stroke-linejoin: round;
}

.iso-label .iso-sub {
  fill: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 500;
}

.iso-tag {
  fill: var(--twilight-indigo);
  stroke: rgba(255, 255, 255, 0.18);
  stroke-width: 1;
  filter: drop-shadow(0 4px 8px rgba(24, 48, 89, 0.25));
}

.iso-label--core text {
  fill: #fff;
  stroke: none;
  font-size: 14px;
  font-weight: 700;
}

.iso-label--core .iso-sub {
  fill: rgba(255, 255, 255, 0.88);
  font-weight: 500;
}

@media (prefers-reduced-motion: no-preference) {
  .iso-float {
    animation: iso-float 3.6s ease-in-out infinite;
  }
}

@media (prefers-reduced-motion: reduce) {
  .iso-packets {
    display: none;
  }
}

@keyframes iso-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-5px);
  }
}
</style>
