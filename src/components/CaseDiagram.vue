<script setup lang="ts">
import type { CaseDiagramKind } from '../data/resume.types'

// Small architecture diagrams for the case studies, drawn in SVG with the
// site's colour tokens so they follow the light and dark themes. Pulses run
// along the connecting lines; under reduced motion the lines stay still.
withDefaults(defineProps<{ kind: CaseDiagramKind; large?: boolean }>(), {
  large: false,
})

// Kernel-plugin: a hub with six plugins around it.
const plugins = [
  { x: 60, y: 46, label: 'Billing' },
  { x: 240, y: 22, label: 'Reports' },
  { x: 420, y: 46, label: 'Notify' },
  { x: 60, y: 214, label: 'Inventory' },
  { x: 240, y: 238, label: 'Client A' },
  { x: 420, y: 214, label: 'Audit' },
]

const clients = ['Web', 'Mobile', 'Partner API']
const services = ['Orders', 'Users', 'Payments']
const apps = ['HR', 'Finance', 'Operations']
const tenants = ['A', 'B', 'C']
</script>

<template>
  <figure class="diagram" :class="{ 'diagram--large': large }">
    <!-- Kernel with plugins -->
    <svg
      v-if="kind === 'kernel'"
      viewBox="0 0 480 260"
      role="img"
      aria-label="A kernel in the centre with six plugins connected to it"
    >
      <g class="diagram__lines">
        <line
          v-for="p in plugins"
          :key="p.label"
          :x1="240"
          :y1="130"
          :x2="p.x"
          :y2="p.y"
        />
      </g>
      <g class="diagram__pulses">
        <line
          v-for="(p, i) in plugins"
          :key="p.label"
          :x1="240"
          :y1="130"
          :x2="p.x"
          :y2="p.y"
          :style="{ animationDelay: `${i * 0.45}s` }"
        />
      </g>
      <g v-for="p in plugins" :key="p.label">
        <rect class="diagram__node" :x="p.x - 46" :y="p.y - 15" width="92" height="30" rx="8" />
        <text class="diagram__label" :x="p.x" :y="p.y + 4">{{ p.label }}</text>
      </g>
      <rect class="diagram__core" x="166" y="96" width="148" height="68" rx="12" />
      <text class="diagram__core-label" x="240" y="126">Kernel</text>
      <text class="diagram__core-sub" x="240" y="145">config · events · db</text>
    </svg>

    <!-- Clients, gateway, services -->
    <svg
      v-else-if="kind === 'gateway'"
      viewBox="0 0 480 260"
      role="img"
      aria-label="Web, mobile and partner clients pass through one gateway to three services"
    >
      <g class="diagram__lines">
        <line v-for="(_, i) in clients" :key="`c${i}`" x1="108" :y1="58 + i * 72" x2="170" y2="130" />
        <line v-for="(_, i) in services" :key="`s${i}`" x1="310" y1="130" x2="372" :y2="58 + i * 72" />
      </g>
      <g class="diagram__pulses">
        <line
          v-for="(_, i) in clients"
          :key="`cp${i}`"
          x1="108"
          :y1="58 + i * 72"
          x2="170"
          y2="130"
          :style="{ animationDelay: `${i * 0.5}s` }"
        />
        <line
          v-for="(_, i) in services"
          :key="`sp${i}`"
          x1="310"
          y1="130"
          x2="372"
          :y2="58 + i * 72"
          :style="{ animationDelay: `${0.9 + i * 0.5}s` }"
        />
      </g>
      <g v-for="(c, i) in clients" :key="c">
        <rect class="diagram__node" x="12" :y="43 + i * 72" width="96" height="30" rx="8" />
        <text class="diagram__label" x="60" :y="62 + i * 72">{{ c }}</text>
      </g>
      <rect class="diagram__core" x="170" y="40" width="140" height="180" rx="12" />
      <text class="diagram__core-label" x="240" y="70">Gateway</text>
      <g v-for="(m, i) in ['Auth', 'Rate limit', 'Request ID', 'Logging']" :key="m">
        <rect class="diagram__chip" x="186" :y="88 + i * 31" width="108" height="23" rx="6" />
        <text class="diagram__chip-label" x="240" :y="103 + i * 31">{{ m }}</text>
      </g>
      <g v-for="(s, i) in services" :key="s">
        <rect class="diagram__node" x="372" :y="43 + i * 72" width="96" height="30" rx="8" />
        <text class="diagram__label" x="420" :y="62 + i * 72">{{ s }}</text>
      </g>
    </svg>

    <!-- Tenants, tenant router, one database per tenant -->
    <svg
      v-else-if="kind === 'multidb'"
      viewBox="0 0 480 260"
      role="img"
      aria-label="Requests from three tenants pass through one tenant router, which connects each to its own database"
    >
      <g class="diagram__lines">
        <line v-for="(_, i) in tenants" :key="`t${i}`" x1="108" :y1="58 + i * 72" x2="170" :y2="58 + i * 72" />
        <line v-for="(_, i) in tenants" :key="`d${i}`" x1="310" :y1="58 + i * 72" x2="380" :y2="58 + i * 72" />
      </g>
      <g class="diagram__pulses">
        <line
          v-for="(_, i) in tenants"
          :key="`tp${i}`"
          x1="108"
          :y1="58 + i * 72"
          x2="170"
          :y2="58 + i * 72"
          :style="{ animationDelay: `${i * 0.6}s` }"
        />
        <line
          v-for="(_, i) in tenants"
          :key="`dp${i}`"
          x1="310"
          :y1="58 + i * 72"
          x2="380"
          :y2="58 + i * 72"
          :style="{ animationDelay: `${0.8 + i * 0.6}s` }"
        />
      </g>
      <g v-for="(t, i) in tenants" :key="t">
        <rect class="diagram__node" x="12" :y="43 + i * 72" width="96" height="30" rx="8" />
        <text class="diagram__label diagram__label--mono" x="60" :y="62 + i * 72">
          {{ t.toLowerCase() }}.app.io
        </text>
      </g>
      <rect class="diagram__core" x="170" y="40" width="140" height="180" rx="12" />
      <text class="diagram__core-label" x="240" y="70">Tenant router</text>
      <g v-for="(m, i) in ['Resolve tenant', 'Catalog lookup', 'Connection pool', 'Migrations']" :key="m">
        <rect class="diagram__chip" x="186" :y="88 + i * 31" width="108" height="23" rx="6" />
        <text class="diagram__chip-label" x="240" :y="103 + i * 31">{{ m }}</text>
      </g>
      <g v-for="(t, i) in tenants" :key="`db${t}`">
        <path
          class="diagram__node"
          :d="`M380 ${44 + i * 72} v28 a44 7 0 0 0 88 0 v-28`"
        />
        <ellipse class="diagram__node" cx="424" :cy="44 + i * 72" rx="44" ry="7" />
        <text class="diagram__label" x="424" :y="69 + i * 72">Tenant {{ t }}</text>
      </g>
    </svg>

    <!-- Users, identity service, applications -->
    <svg
      v-else
      viewBox="0 0 480 260"
      role="img"
      aria-label="Employees sign in once through the identity service, which issues tokens to three applications"
    >
      <g class="diagram__lines">
        <line x1="108" y1="130" x2="170" y2="130" />
        <line v-for="(_, i) in apps" :key="`a${i}`" x1="310" y1="130" x2="372" :y2="58 + i * 72" />
      </g>
      <g class="diagram__pulses">
        <line x1="108" y1="130" x2="170" y2="130" />
        <line
          v-for="(_, i) in apps"
          :key="`ap${i}`"
          x1="310"
          y1="130"
          x2="372"
          :y2="58 + i * 72"
          :style="{ animationDelay: `${0.7 + i * 0.5}s` }"
        />
      </g>
      <rect class="diagram__node" x="12" y="108" width="96" height="44" rx="8" />
      <text class="diagram__label" x="60" y="127">Employee</text>
      <text class="diagram__sub" x="60" y="142">one login</text>
      <rect class="diagram__core" x="170" y="40" width="140" height="180" rx="12" />
      <text class="diagram__core-label" x="240" y="70">Identity</text>
      <g v-for="(m, i) in ['Sign-in (SSO)', 'Roles', 'Permissions', 'Signed tokens']" :key="m">
        <rect class="diagram__chip" x="186" :y="88 + i * 31" width="108" height="23" rx="6" />
        <text class="diagram__chip-label" x="240" :y="103 + i * 31">{{ m }}</text>
      </g>
      <g v-for="(a, i) in apps" :key="a">
        <rect class="diagram__node" x="372" :y="43 + i * 72" width="96" height="30" rx="8" />
        <text class="diagram__label" x="420" :y="62 + i * 72">{{ a }}</text>
      </g>
    </svg>
  </figure>
</template>

<style scoped>
.diagram {
  margin: 0;
  padding: 14px;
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
}

.diagram__lines line {
  stroke: var(--border-strong);
  stroke-width: 1.5;
}

.diagram__pulses line {
  stroke: var(--accent);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-dasharray: 10 400;
  stroke-dashoffset: 10;
  opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .diagram__pulses line {
    animation: pulse 3s linear infinite;
  }
}

@keyframes pulse {
  0% {
    stroke-dashoffset: 10;
    opacity: 0;
  }
  10% {
    opacity: 1;
  }
  60% {
    opacity: 1;
  }
  75%,
  100% {
    stroke-dashoffset: -190;
    opacity: 0;
  }
}

.diagram__node {
  fill: var(--surface);
  stroke: var(--border-strong);
}

.diagram__core {
  fill: var(--action);
}

.diagram__chip {
  fill: rgba(255, 255, 255, 0.16);
}

text {
  text-anchor: middle;
}

.diagram__label {
  fill: var(--text);
  font-size: 12px;
  font-weight: 600;
}

.diagram__label--mono {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
}

.diagram__sub {
  fill: var(--text-muted);
  font-size: 10px;
}

.diagram__core-label {
  fill: #fff;
  font-size: 15px;
  font-weight: 700;
}

.diagram__core-sub {
  fill: rgba(255, 255, 255, 0.85);
  font-size: 10px;
  font-family: var(--font-mono);
}

.diagram__chip-label {
  fill: #fff;
  font-size: 11px;
  font-weight: 500;
}
</style>
