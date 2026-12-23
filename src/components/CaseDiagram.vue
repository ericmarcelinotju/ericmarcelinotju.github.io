<script setup lang="ts">
import { computed } from 'vue'
import type { CaseDiagramKind } from '../data/resume.types'

// Isometric architecture scenes for the case studies, drawn in SVG with the
// site's colour tokens so they follow the light and dark themes. Each scene
// sits on a gridded floor: devices and people on one side, the system in the
// middle, and small packets travelling along the tracks between them. Under
// reduced motion nothing moves; the scene is drawn at rest.
const props = withDefaults(defineProps<{ kind: CaseDiagramKind; large?: boolean }>(), {
  large: false,
})

const reduce =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Tone = 'core' | 'node' | 'accent'
type Shape = 'box' | 'cyl' | 'person' | 'monitor' | 'phone' | 'door' | 'hub' | 'plug' | 'lock' | 'router'

interface Block {
  shape: Shape
  /** Footprint origin and size, in grid units. */
  x: number
  y: number
  w: number
  d: number
  /** Overall height (labels sit above it), and how far above the floor it starts. */
  h: number
  z?: number
  tone: Tone
  label?: string
  sub?: string
  /** Stacked layers, for a server rack or a database. */
  layers?: number
  /** Plug in and out: slide this far (grid units) toward `toward`, with a delay. */
  plug?: { dx: number; dy: number; delay: number }
  /** Float the core tag this many units above the block (clear of a shackle or antennas). */
  tagAbove?: number
  /** Nudge the tag sideways on screen, in pixels, to keep it off neighbours. */
  tagDx?: number
  /** For a hub: the sockets in its wall, by angle, each glowing in time with its plug. */
  sockets?: { a: number; delay: number }[]
}

interface Link {
  from: [number, number]
  to: [number, number]
  delay: number
}

interface Scene {
  label: string
  blocks: Block[]
  links: Link[]
  /** Leave the packets out (the kernel scene animates its plugs instead). */
  noPackets?: boolean
}

// --- Projection ------------------------------------------------------------
const U = 19 // pixels per grid unit
const COS = Math.cos(Math.PI / 6)
const SIN = 0.5

type P = [number, number]
function iso(x: number, y: number, z = 0): P {
  return [(x - y) * COS * U, (x + y) * SIN * U - z * U]
}
const f1 = (n: number) => n.toFixed(1)
const pts = (list: P[]) => list.map(([a, b]) => `${f1(a)},${f1(b)}`).join(' ')
const line = (a: P, b: P) => `M${f1(a[0])},${f1(a[1])} L${f1(b[0])},${f1(b[1])}`

// --- Primitives ------------------------------------------------------------
// Every shape is drawn as a list of these, back to front.
interface Prim {
  el: 'polygon' | 'path' | 'ellipse' | 'circle'
  cls: string
  points?: string
  d?: string
  cx?: number
  cy?: number
  rx?: number
  ry?: number
  r?: number
  /** Animated polygon points (SMIL), looping. */
  anim?: { values: string; dur: number }
  /** Fades in while the plug with this delay is docked. */
  glow?: number
  /** Blinks on and off (a status light), starting after this many seconds. */
  blink?: number
  /** Animated path, in step with the plug timeline that starts at this delay. */
  dAnim?: { values: string; delay: number }
}

function boxPrims(x: number, y: number, z: number, w: number, d: number, h: number, tone: string, extra = ''): Prim[] {
  const t = z + h
  return [
    { el: 'polygon', cls: `f-left t-${tone} ${extra}`, points: pts([iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, t), iso(x, y + d, t)]) },
    { el: 'polygon', cls: `f-right t-${tone} ${extra}`, points: pts([iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, t), iso(x + w, y, t)]) },
    { el: 'polygon', cls: `f-top t-${tone} ${extra}`, points: pts([iso(x, y, t), iso(x + w, y, t), iso(x + w, y + d, t), iso(x, y + d, t)]) },
  ]
}

// An isometric circle of radius r is an ellipse sqrt(1.5) r wide, 1/sqrt(2) r tall.
const RX = Math.SQRT2 * COS
const RY = Math.SQRT2 * SIN

function cylPrims(cx: number, cy: number, r: number, z: number, h: number, tone: string, extra = ''): Prim[] {
  const [sx, base] = iso(cx, cy, z)
  const rx = r * U * RX
  const ry = r * U * RY
  const top = base - h * U
  return [
    { el: 'path', cls: `f-left t-${tone} ${extra}`, d: `M${f1(sx - rx)},${f1(top)} L${f1(sx - rx)},${f1(base)} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(sx + rx)},${f1(base)} L${f1(sx + rx)},${f1(top)} Z` },
    { el: 'ellipse', cls: `f-top t-${tone} ${extra}`, cx: sx, cy: top, rx, ry },
  ]
}

// The +x face of a thin upright slab, inset: a lit screen.
function screenPrims(x: number, y: number, z: number, d: number, h: number, inset: number): Prim[] {
  return [{
    el: 'polygon',
    cls: 'screen',
    points: pts([iso(x, y + inset, z + inset), iso(x, y + d - inset, z + inset), iso(x, y + d - inset, z + h - inset), iso(x, y + inset, z + h - inset)]),
  }, {
    // A header bar and two lines of "content" on the screen.
    el: 'polygon',
    cls: 'screen-ui',
    points: pts([iso(x, y + inset * 2, z + h - inset * 2.2), iso(x, y + d - inset * 2, z + h - inset * 2.2), iso(x, y + d - inset * 2, z + h - inset * 3.2), iso(x, y + inset * 2, z + h - inset * 3.2)]),
  }]
}

function shapePrims(b: Block): Prim[] {
  const z = b.z ?? 0
  const cx = b.x + b.w / 2
  const cy = b.y + b.d / 2
  switch (b.shape) {
    case 'box': {
      const layers = b.layers ?? 1
      const gap = layers > 1 ? 0.1 : 0
      const lh = (b.h - gap * (layers - 1)) / layers
      const out: Prim[] = []
      for (let l = 0; l < layers; l++) {
        const lz = z + l * (lh + gap)
        out.push(...boxPrims(b.x, b.y, lz, b.w, b.d, lh, b.tone))
        if (layers > 1) {
          // A status light on the front of each server unit.
          const [lx, ly] = iso(b.x + b.w, b.y + b.d * 0.8, lz + lh / 2)
          out.push({ el: 'circle', cls: 'led', cx: lx, cy: ly, r: 1.8 })
        }
      }
      return out
    }
    case 'cyl': {
      const layers = b.layers ?? 1
      const gap = layers > 1 ? 0.12 : 0
      const lh = (b.h - gap * (layers - 1)) / layers
      const out: Prim[] = []
      for (let l = 0; l < layers; l++) {
        out.push(...cylPrims(cx, cy, Math.min(b.w, b.d) / 2, z + l * (lh + gap), lh, b.tone))
      }
      return out
    }
    case 'person': {
      // A standing figure facing the flow: legs, torso, arms and a head.
      // Its left and right run along y, so parts are drawn back to front.
      const legH = 0.6
      const torsoH = 0.72
      const out: Prim[] = [
        ...cylPrims(cx, cy - 0.52, 0.13, z + legH - 0.05, 0.62, b.tone), // back arm
        ...cylPrims(cx, cy - 0.18, 0.15, z, legH, b.tone), // back leg
        ...cylPrims(cx, cy + 0.18, 0.15, z, legH, b.tone), // front leg
        ...cylPrims(cx, cy, 0.4, z + legH - 0.04, torsoH, b.tone), // torso
        ...cylPrims(cx, cy + 0.52, 0.13, z + legH - 0.05, 0.62, b.tone), // front arm
      ]
      const headR = 0.34
      const [hx, hy] = iso(cx, cy, z + legH + torsoH + headR * 0.95)
      out.push({ el: 'circle', cls: `head t-${b.tone}`, cx: hx, cy: hy, r: headR * U * 1.05 })
      out.push({ el: 'circle', cls: 'head-shine', cx: hx - headR * U * 0.35, cy: hy - headR * U * 0.35, r: headR * U * 0.3 })
      return out
    }
    case 'monitor': {
      // A desktop: foot, neck, then a thin screen facing the flow (+x).
      const sw = 0.16
      const sx = cx - sw / 2
      const out: Prim[] = [
        ...boxPrims(cx - 0.45, cy - 0.45, z, 0.9, 0.9, 0.08, b.tone),
        ...boxPrims(cx - 0.08, cy - 0.08, z + 0.08, 0.16, 0.16, 0.45, b.tone),
        ...boxPrims(sx, b.y, z + 0.5, sw, b.d, b.h - 0.5, b.tone),
      ]
      out.push(...screenPrims(sx + sw, b.y, z + 0.5, b.d, b.h - 0.5, 0.09))
      return out
    }
    case 'phone': {
      // A smartphone standing on its edge, screen facing the flow (+x).
      const pw = 0.14
      const px = cx - pw / 2
      const out: Prim[] = [...boxPrims(px, b.y, z, pw, b.d, b.h, b.tone)]
      out.push(...screenPrims(px + pw, b.y, z, b.d, b.h, 0.07))
      // Camera notch.
      const [nx, ny] = iso(px + pw, cy, z + b.h - 0.07)
      out.push({ el: 'circle', cls: 'notch', cx: nx, cy: ny + 2.5, r: 1.4 })
      return out
    }
    case 'door':
      return doorPrims(b)
    case 'hub':
      return hubPrims(b)
    case 'plug':
      return plugPrims(b)
    case 'lock':
      return lockPrims(b)
    case 'router':
      return routerPrims(b)
  }
}

// A polygon flat on the +x face of a block (the face toward the flow), from
// points given as (y, z) pairs on that face.
const onXFace = (x: number, yz: [number, number][]) => pts(yz.map(([y, z]) => iso(x, y, z)))

// The identity service: a padlock. The body is a rounded block (a rounded
// profile across the flow, extruded along it) with a keyhole on the face
// toward the apps; the shackle arches over the top in the same plane as that
// face, so the lock reads face-on like a real padlock.
function lockPrims(b: Block): Prim[] {
  const z = b.z ?? 0
  const x0 = b.x
  const x1 = b.x + b.w
  const cy = b.y + b.d / 2
  const out: Prim[] = []

  // Profile in (y, z), counter-clockwise: small radius on top, large below.
  const rTop = 0.22
  const rBot = Math.min(b.d, b.h) * 0.38
  const y0 = b.y
  const y1 = b.y + b.d
  const zt = z + b.h
  const arcPts = (cy0: number, cz0: number, r: number, from: number, to: number) => {
    const list: [number, number][] = []
    const n = 8
    for (let k = 0; k <= n; k++) {
      const t = from + ((to - from) * k) / n
      list.push([cy0 + Math.cos(t) * r, cz0 + Math.sin(t) * r])
    }
    return list
  }
  const profile: [number, number][] = [
    ...arcPts(y0 + rBot, z + rBot, rBot, Math.PI, Math.PI * 1.5), // bottom left
    ...arcPts(y1 - rBot, z + rBot, rBot, Math.PI * 1.5, Math.PI * 2), // bottom right
    ...arcPts(y1 - rTop, zt - rTop, rTop, 0, Math.PI / 2), // top right
    ...arcPts(y0 + rTop, zt - rTop, rTop, Math.PI / 2, Math.PI), // top left
  ]

  // Sides: one strip per profile edge, drawn only where it faces the viewer
  // (normal . (1, 1, 1) > 0 in iso). Lit from above, so steep edges are darker.
  for (let i = 0; i < profile.length; i++) {
    const [ya, za] = profile[i]
    const [yb, zb] = profile[(i + 1) % profile.length]
    const ny = zb - za
    const nz = -(yb - ya)
    if (ny + nz <= 0) continue
    const len = Math.hypot(ny, nz) || 1
    const up = nz / len
    const shade = up > 0.7 ? 'f-top' : up > 0.2 ? 'f-mid' : 'f-left'
    out.push({
      el: 'polygon',
      cls: `${shade} t-${b.tone} lock-side`,
      points: pts([iso(x0, ya, za), iso(x0, yb, zb), iso(x1, yb, zb), iso(x1, ya, za)]),
    })
  }
  // Front face, toward the apps.
  out.push({ el: 'polygon', cls: `f-right t-${b.tone}`, points: onXFace(x1, profile) })
  // A lighter plate around the keyhole.
  const kz = z + b.h * 0.48
  const ring = (r: number): [number, number][] =>
    Array.from({ length: 20 }, (_, k) => {
      const t = (k / 20) * Math.PI * 2
      return [cy + Math.cos(t) * r, kz + 0.05 + Math.sin(t) * r] as [number, number]
    })
  out.push({ el: 'polygon', cls: 'key-plate', points: onXFace(x1, ring(0.42)) })
  // Keyhole: a round hole and a tapering slot below it.
  out.push({ el: 'polygon', cls: 'keyhole', points: onXFace(x1, ring(0.14).map(([y, zz]) => [y, zz + 0.1])) })
  out.push({
    el: 'polygon',
    cls: 'keyhole',
    points: onXFace(x1, [[cy - 0.06, kz + 0.12], [cy + 0.06, kz + 0.12], [cy + 0.12, kz - 0.28], [cy - 0.12, kz - 0.28]]),
  })

  // Shackle: two legs rising out of the top and a half circle between them,
  // in the plane through the middle of the body. It is drawn after the body:
  // all of it is above the top surface, so nothing of the body hides it.
  const sx = (x0 + x1) / 2
  const r = b.d * 0.3
  const legs = 0.5
  const steps = 20
  const arc: P[] = [iso(sx, cy - r, zt), iso(sx, cy - r, zt + legs)]
  for (let k = 1; k < steps; k++) {
    const t = Math.PI - (k / steps) * Math.PI
    arc.push(iso(sx, cy + Math.cos(t) * r, zt + legs + Math.sin(t) * r))
  }
  arc.push(iso(sx, cy + r, zt + legs), iso(sx, cy + r, zt))
  const d = 'M' + arc.map(([a, c]) => `${f1(a)},${f1(c)}`).join(' L')
  out.push({ el: 'path', cls: 'shackle-edge', d }, { el: 'path', cls: 'shackle', d })
  return out
}

// The tenant router: a network router. A low case with two antennas at the
// back, and a row of blinking lights and ports on the face toward the databases.
function routerPrims(b: Block): Prim[] {
  const z = b.z ?? 0
  const out: Prim[] = []
  const antenna = (y: number) => {
    const ax = b.x + 0.35
    out.push(...cylPrims(ax, y, 0.12, z + b.h * 0.6, 1.5, 'node'))
    const [tx, ty] = iso(ax, y, z + b.h * 0.6 + 1.5)
    out.push({ el: 'circle', cls: 'antenna-tip', cx: tx, cy: ty, r: 3 })
  }
  // The antenna further back (smaller y) goes first; both sit behind the case.
  antenna(b.y + 0.6)
  antenna(b.y + b.d - 0.6)
  out.push(...boxPrims(b.x, b.y, z, b.w, b.d, b.h, b.tone))
  // Front panel: lights in a row, then ports.
  const fx = b.x + b.w
  const lights = 5
  for (let k = 0; k < lights; k++) {
    const [lx, ly] = iso(fx, b.y + 0.55 + k * 0.42, z + b.h * 0.62)
    out.push({ el: 'circle', cls: 'led', cx: lx, cy: ly, r: 2.6, blink: k * 0.37 })
  }
  for (let k = 0; k < 3; k++) {
    const y0 = b.y + b.d - 1.55 + k * 0.45
    out.push({
      el: 'polygon',
      cls: 'port',
      points: onXFace(fx, [[y0, z + b.h * 0.3], [y0 + 0.3, z + b.h * 0.3], [y0 + 0.3, z + b.h * 0.7], [y0, z + b.h * 0.7]]),
    })
  }
  return out
}

// A box turned to face direction (ux, uy): length along it, width across.
// Only the side faces turned toward the viewer (normal x + y > 0) are drawn.
function orientedBox(cx: number, cy: number, ux: number, uy: number, len: number, wid: number, z: number, h: number, tone: string): Prim[] {
  const tx = -uy
  const ty = ux
  const at = (s: number, r: number, zz: number) =>
    iso(cx + ux * s * len / 2 + tx * r * wid / 2, cy + uy * s * len / 2 + ty * r * wid / 2, zz)
  const sides: { n: [number, number]; c: [number, number][] }[] = [
    { n: [ux, uy], c: [[1, -1], [1, 1]] },
    { n: [-ux, -uy], c: [[-1, 1], [-1, -1]] },
    { n: [tx, ty], c: [[1, 1], [-1, 1]] },
    { n: [-tx, -ty], c: [[-1, -1], [1, -1]] },
  ]
  const out: Prim[] = []
  for (const side of sides) {
    if (side.n[0] + side.n[1] <= 0) continue
    const [a, b] = side.c
    const shade = side.n[1] > side.n[0] ? 'f-left' : 'f-right'
    out.push({
      el: 'polygon',
      cls: `${shade} t-${tone}`,
      points: pts([at(a[0], a[1], z), at(b[0], b[1], z), at(b[0], b[1], z + h), at(a[0], a[1], z + h)]),
    })
  }
  out.push({
    el: 'polygon',
    cls: `f-top t-${tone}`,
    points: pts([at(-1, -1, z + h), at(1, -1, z + h), at(1, 1, z + h), at(-1, 1, z + h)]),
  })
  return out
}

// Sockets and plugs share one height, so the pins line up with the holes.
const SOCKET_Z = 0.72

// The kernel: a round hub with a socket in its wall for each plugin. Sockets
// on the far side are hidden by the hub itself, so only the near ones are drawn.
function hubPrims(b: Block): Prim[] {
  const cx = b.x + b.w / 2
  const cy = b.y + b.d / 2
  const r = Math.min(b.w, b.d) / 2
  const out: Prim[] = [...cylPrims(cx, cy, r, b.z ?? 0, b.h, b.tone)]
  for (const s of b.sockets ?? []) {
    const ux = Math.cos(s.a)
    const uy = Math.sin(s.a)
    if (ux + uy < 0.2) continue
    const tx = -uy
    const ty = ux
    const wx = cx + ux * (r + 0.02)
    const wy = cy + uy * (r + 0.02)
    const plate = pts([
      iso(wx - tx * 0.42, wy - ty * 0.42, SOCKET_Z - 0.34),
      iso(wx + tx * 0.42, wy + ty * 0.42, SOCKET_Z - 0.34),
      iso(wx + tx * 0.42, wy + ty * 0.42, SOCKET_Z + 0.34),
      iso(wx - tx * 0.42, wy - ty * 0.42, SOCKET_Z + 0.34),
    ])
    out.push({ el: 'polygon', cls: 'socket', points: plate })
    out.push({ el: 'polygon', cls: 'socket-glow', points: plate, glow: s.delay })
    for (const side of [-1, 1]) {
      const hx = wx + tx * 0.15 * side
      const hy = wy + ty * 0.15 * side
      out.push({ el: 'path', cls: 'hole', d: line(iso(hx, hy, SOCKET_Z - 0.12), iso(hx, hy, SOCKET_Z + 0.12)) })
    }
  }
  return out
}

// A plugin: an electrical plug with two pins pointing at its socket and a
// cable trailing away along the floor. Parts are drawn back to front.
function plugPrims(b: Block): Prim[] {
  const p = b.plug!
  const len = Math.hypot(p.dx, p.dy)
  const ux = -p.dx / len // pointing away from the kernel
  const uy = -p.dy / len
  const tx = -uy
  const ty = ux
  const cx = b.x + b.w / 2
  const cy = b.y + b.d / 2
  const bodyLen = BODY_LEN
  const bodyH = 0.62
  const z = SOCKET_Z - bodyH / 2
  // Pins leave the body's front face (toward the kernel).
  const fx = cx - ux * bodyLen / 2
  const fy = cy - uy * bodyLen / 2
  // As the plug travels in, the part of each pin that has entered the wall
  // is cut off, so the pins appear to slide into the socket's holes. Pins are
  // in the plug's own (moving) coordinates; only their visible length changes.
  const frontGap = Math.hypot(fx - HUB_CX, fy - HUB_CY) - HUB_R // wall distance when out
  const pinAt = (side: number, progress: number) => {
    const visible = Math.max(0, Math.min(PIN_LEN, frontGap - PULL * progress))
    const bx0 = fx + tx * 0.15 * side
    const by0 = fy + ty * 0.15 * side
    return line(iso(bx0, by0, SOCKET_Z), iso(bx0 - ux * visible, by0 - uy * visible, SOCKET_Z))
  }
  const pins: Prim[] = [-1, 1].map((side) => ({
    el: 'path' as const,
    cls: 'pin',
    d: pinAt(side, 0),
    dAnim: { values: PLUG_KEYS.map(([, pr]) => pinAt(side, pr)).join(';'), delay: p.delay },
  }))
  // The cable leaves the back, drops to the floor and runs outward.
  const bx = cx + ux * bodyLen / 2
  const by = cy + uy * bodyLen / 2
  const [c0x, c0y] = iso(bx, by, SOCKET_Z)
  const [c1x, c1y] = iso(bx + ux * 0.7, by + uy * 0.7, 0.05)
  const [c2x, c2y] = iso(bx + ux * 1.9, by + uy * 1.9, 0.03)
  const cable: Prim = {
    el: 'path',
    cls: 'cable',
    d: `M${f1(c0x)},${f1(c0y)} Q${f1(c1x)},${f1(c0y)} ${f1(c1x)},${f1(c1y)} T${f1(c2x)},${f1(c2y)}`,
  }
  // The strain relief: a short, narrower collar where the cable meets the body.
  const collar = orientedBox(cx + ux * (bodyLen / 2 + 0.12), cy + uy * (bodyLen / 2 + 0.12), ux, uy, 0.24, 0.42, SOCKET_Z - 0.17, 0.34, b.tone)
  const body = orientedBox(cx, cy, ux, uy, bodyLen, b.w * 0.62, z, bodyH, b.tone)
  // Toward the viewer means x + y increasing on the floor.
  const pinsInFront = -ux - uy > 0
  const cableInFront = ux + uy > 0
  return [
    ...(cableInFront ? [] : [cable, ...collar]),
    ...(pinsInFront ? [] : pins),
    ...body,
    ...(pinsInFront ? pins : []),
    ...(cableInFront ? [...collar, cable] : []),
  ]
}

// A revolving door: a floor disc, a glass drum, four wings that turn, and a
// canopy on top. The wings are four-fold symmetric, so animating a quarter
// turn and looping it looks like continuous rotation.
function doorPrims(b: Block): Prim[] {
  const z = b.z ?? 0
  const cx = b.x + b.w / 2
  const cy = b.y + b.d / 2
  const r = Math.min(b.w, b.d) / 2
  const h = b.h - 0.3
  const out: Prim[] = []
  // Floor disc.
  out.push(...cylPrims(cx, cy, r + 0.15, z, 0.08, 'node'))
  // The glass drum, behind the wings.
  out.push(...cylPrims(cx, cy, r, z + 0.08, h, 'glass').slice(0, 1))
  const wing = (a: number): string => {
    const ex = cx + Math.cos(a) * r * 0.96
    const ey = cy + Math.sin(a) * r * 0.96
    return pts([iso(cx, cy, z + 0.08), iso(ex, ey, z + 0.08), iso(ex, ey, z + 0.08 + h), iso(cx, cy, z + 0.08 + h)])
  }
  const steps = 24
  for (let k = 0; k < 4; k++) {
    const base = (k * Math.PI) / 2 + Math.PI / 8
    const values: string[] = []
    for (let s = 0; s <= steps; s++) values.push(wing(base + (s / steps) * (Math.PI / 2)))
    out.push({ el: 'polygon', cls: 'wing', points: values[0], anim: { values: values.join(';'), dur: 3.2 } })
  }
  // Central post.
  out.push({ el: 'path', cls: 'post', d: line(iso(cx, cy, z + 0.08), iso(cx, cy, z + 0.08 + h)) })
  // Front edge of the glass, drawn over the wings.
  const [sx, base] = iso(cx, cy, z + 0.08)
  const rx = r * U * RX
  const ry = r * U * RY
  out.push({ el: 'path', cls: 'glass-edge', d: `M${f1(sx - rx)},${f1(base)} A${f1(rx)},${f1(ry)} 0 0 0 ${f1(sx + rx)},${f1(base)} M${f1(sx - rx)},${f1(base - h * U)} L${f1(sx - rx)},${f1(base)} M${f1(sx + rx)},${f1(base - h * U)} L${f1(sx + rx)},${f1(base)}` })
  // Canopy.
  out.push(...cylPrims(cx, cy, r + 0.15, z + 0.08 + h, 0.22, b.tone))
  return out
}

// --- Scenes ----------------------------------------------------------------
// Flow runs along +x (down and to the right on screen); rows sit along y.

const centre = (b: Block): [number, number] => [b.x + b.w / 2, b.y + b.d / 2]

// Unplugged, a plug rests PULL units out from its socket; plugging in pushes
// it straight home so its pins slide into the holes.
const PULL = 1.6
const HUB_R = 2.1
const HUB_CX = 6
const HUB_CY = 6
const PIN_LEN = 0.5
const BODY_LEN = 0.95

function kernelScene(): Scene {
  const core: Block = {
    shape: 'hub', x: 6 - HUB_R, y: 6 - HUB_R, w: HUB_R * 2, d: HUB_R * 2, h: 1.5, tone: 'core',
    label: 'Kernel', sockets: [],
  }
  const names = ['Reports', 'Notify', 'Audit', 'Client A', 'Inventory', 'Billing']
  const blocks: Block[] = [core]
  names.forEach((label, i) => {
    // Offset so no plug points straight at the viewer, where it would hide its socket.
    const a = (i / names.length) * Math.PI * 2 - Math.PI * 0.75 + Math.PI / 6
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    // Docked, the body sits flush on the socket plate with the pins all the way in.
    const plugged = HUB_R + 0.05 + BODY_LEN / 2
    const out = plugged + PULL
    const delay = i * 1.1
    blocks.push({
      shape: 'plug', x: 6 + ux * out - 0.6, y: 6 + uy * out - 0.6, w: 1.2, d: 1.2, h: SOCKET_Z + 0.31,
      tone: 'accent', label,
      plug: { dx: -ux * PULL, dy: -uy * PULL, delay },
    })
    core.sockets!.push({ a, delay })
  })
  return {
    label: 'A round kernel with a socket for each plugin; six plugins, drawn as electrical plugs, take turns plugging in and unplugging',
    blocks,
    links: [],
    noPackets: true,
  }
}

function row(i: number, x: number, shape: Shape, label: string, tone: Tone, extra: Partial<Block> = {}): Block {
  const tall: Partial<Record<Shape, number>> = { monitor: 1.55, phone: 1.25, person: 2.1 }
  return { shape, x, y: i * 3, w: 1.8, d: 1.8, h: tall[shape] ?? 0.8, tone, label, ...extra }
}

// Left items -> middle -> right items. With `converge`, every track meets
// at the middle's centre (a single door) instead of running straight across.
function throughScene(left: Block[], middle: Block, right: Block[], label: string, converge = false): Scene {
  const [mx, my] = centre(middle)
  const links: Link[] = []
  left.forEach((b, i) => {
    const [cx, cy] = centre(b)
    links.push({ from: [cx, cy], to: [mx, converge ? my : cy], delay: i * 0.7 })
  })
  right.forEach((b, i) => {
    const [cx, cy] = centre(b)
    links.push({ from: [mx, converge ? my : cy], to: [cx, cy], delay: 1.2 + i * 0.7 })
  })
  return { label, blocks: [...left, middle, ...right], links }
}

function gatewayScene(): Scene {
  return throughScene(
    [
      row(0, 0, 'monitor', 'Web', 'node'),
      row(1, 0, 'phone', 'Mobile', 'node', { y: 3.1, d: 1.2, h: 1.6 }),
      row(2, 0, 'box', 'Partner API', 'node', { h: 1.1, layers: 3 }),
    ],
    {
      shape: 'door', x: 5.2, y: 1.9, w: 4, d: 4, h: 2.6, tone: 'core',
      label: 'Gateway',
    },
    [row(0, 11.4, 'box', 'Orders', 'accent'), row(1, 11.4, 'box', 'Users', 'accent'), row(2, 11.4, 'box', 'Payments', 'accent')],
    'Web, mobile and partner clients all pass through one gateway, drawn as a revolving door, to three services',
    true,
  )
}

function iamScene(): Scene {
  return throughScene(
    [row(1, 0, 'person', 'Employee', 'accent', { sub: 'one login' })],
    {
      shape: 'lock', x: 6.4, y: 2.6, w: 1.1, d: 2.6, h: 1.9, tone: 'core',
      label: 'Identity', sub: 'SSO · roles · tokens', tagAbove: 2.1,
    },
    [row(0, 11.4, 'box', 'HR', 'accent'), row(1, 11.4, 'box', 'Finance', 'accent'), row(2, 11.4, 'box', 'Operations', 'accent')],
    'An employee signs in once through the identity service, drawn as a padlock, which issues tokens to three applications',
    true,
  )
}

function multidbScene(): Scene {
  return throughScene(
    ['a.app.io', 'b.app.io', 'c.app.io'].map((l, i) => row(i, 0, 'monitor', l, 'node')),
    {
      shape: 'router', x: 5.6, y: 1.7, w: 2.4, d: 4.4, h: 0.8, tone: 'core',
      label: 'Tenant router', sub: 'resolve · catalog · pool', tagAbove: 2.3, tagDx: 70,
    },
    ['Tenant A', 'Tenant B', 'Tenant C'].map((l, i) => row(i, 11.4, 'cyl', l, 'accent', { h: 1.3, layers: 3 })),
    'Requests from three tenants pass through one tenant router, drawn as a network router, which connects each to its own database',
    true,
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

// --- Plug and unplug -------------------------------------------------------
// Each plugin rides in, stays docked while its socket glows, then pulls out
// and rests. Plugins are staggered so one is always on the move.
const PLUG_DUR = 6.6

// The timeline as [time, progress] keys, sampled from an easing curve so the
// plug's slide and its pins' length move in exact step (linear between keys).
// Progress 0 is pulled out, 1 is fully home.
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
// Push in and seat: a slight overshoot at the end that settles back, so the
// plug lands with a small, firm bump against the socket.
const pushIn = (t: number) =>
  t <= 0.85 ? 1.03 * easeInOut(t / 0.85) : 1.03 - 0.03 * ((t - 0.85) / 0.15)
const PLUG_KEYS: [number, number][] = (() => {
  const keys: [number, number][] = []
  const steps = 12
  for (let k = 0; k <= steps; k++) keys.push([0.15 * (k / steps), pushIn(k / steps)])
  keys.push([0.55, 1])
  for (let k = 1; k <= steps; k++) keys.push([0.55 + 0.14 * (k / steps), 1 - easeInOut(k / steps)])
  keys.push([1, 0])
  return keys
})()
const PLUG_TIMES = PLUG_KEYS.map(([t]) => t.toFixed(4)).join(';')

function plugValues(p: Block['plug']) {
  if (!p) return ''
  const len = Math.hypot(p.dx, p.dy)
  return PLUG_KEYS.map(([, pr]) => {
    const [sx, sy] = iso((p.dx / len) * PULL * pr, (p.dy / len) * PULL * pr)
    return `${f1(sx)},${f1(sy)}`
  }).join(';')
}

// --- Drawing order ---------------------------------------------------------
const drawn = computed(() =>
  scene.value.blocks
    .map((b, i) => ({
      key: `b${i}`,
      prims: shapePrims(b),
      plug: b.plug ? { values: plugValues(b.plug), delay: b.plug.delay } : undefined,
      // Painter's order: further back (smaller x + y) first. Plugins sort by
      // their docked position so they stay in front of or behind the kernel.
      depth: b.x + b.w / 2 + b.y + b.d / 2 + (b.plug ? b.plug.dx + b.plug.dy : 0),
    }))
    .sort((a, b) => a.depth - b.depth),
)

const labels = computed(() =>
  scene.value.blocks
    .filter((b) => b.label)
    .map((b, i) => {
      const [x, y] = iso(b.x + b.w / 2, b.y + b.d / 2, (b.z ?? 0) + b.h)
      const core = b.tone === 'core'
      const lift = b.shape === 'cyl' ? Math.min(b.w, b.d) * U * 0.35 : 0
      return {
        key: `l${i}`,
        x: x + (b.tagDx ?? 0),
        // Core labels sit in a tag centred on the block's top; the rest float above.
        y: b.tagAbove
          ? iso(b.x + b.w / 2, b.y + b.d / 2, (b.z ?? 0) + b.h + b.tagAbove)[1] - 4
          : core ? y + (b.sub ? 14 : 6) : y - 10 - lift,
        // Rough tag width from character counts (bold sans, then mono).
        tagW: Math.max(b.label!.length * 8.4, (b.sub?.length ?? 0) * 5.9) + 20,
        text: b.label!,
        sub: b.sub,
        core,
        plug: b.plug ? { values: plugValues(b.plug), delay: b.plug.delay } : undefined,
      }
    }),
)

const links = computed(() =>
  scene.value.links.map((l, i) => {
    const a = iso(l.from[0], l.from[1], 0.02)
    const b = iso(l.to[0], l.to[1], 0.02)
    return { key: `k${i}`, d: line(a, b), delay: l.delay }
  }),
)

// A small cube, centred on its base, that rides along the tracks.
const packet = boxPrims(-0.16, -0.16, 0.05, 0.32, 0.32, 0.32, 'packet')
const showPackets = computed(() => !scene.value.noPackets)

// The floor: a thin slab under everything, with a faint grid on top.
const floor = computed(() => {
  const bs = scene.value.blocks
  const minX = Math.floor(Math.min(...bs.map((b) => b.x))) - 1
  const minY = Math.floor(Math.min(...bs.map((b) => b.y))) - 1
  const maxX = Math.ceil(Math.max(...bs.map((b) => b.x + b.w))) + 1
  const maxY = Math.ceil(Math.max(...bs.map((b) => b.y + b.d))) + 1
  const faces = boxPrims(minX, minY, -0.35, maxX - minX, maxY - minY, 0.35, 'floor')
  const grid: string[] = []
  for (let x = minX + 1; x < maxX; x++) grid.push(line(iso(x, minY), iso(x, maxY)))
  for (let y = minY + 1; y < maxY; y++) grid.push(line(iso(minX, y), iso(maxX, y)))
  // Fit the view to everything drawn: the floor, each block's top and the labels.
  const points: P[] = [iso(minX, minY), iso(maxX, minY), iso(minX, maxY), iso(maxX, maxY, -0.35)]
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
      <g v-if="showPackets && !reduce" class="iso-packets">
        <g v-for="l in links" :key="`p${l.key}`" opacity="0">
          <polygon v-for="(f, i) in packet" :key="i" :class="f.cls" :points="f.points" />
          <animateMotion :path="l.d" dur="2.6s" :begin="`${l.delay}s`" repeatCount="indefinite"
            calcMode="spline" keyTimes="0;1" keySplines="0.45 0 0.55 1" />
          <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.85;1" dur="2.6s"
            :begin="`${l.delay}s`" repeatCount="indefinite" />
        </g>
      </g>

      <g v-for="item in drawn" :key="item.key">
        <animateTransform v-if="item.plug && !reduce" attributeName="transform" type="translate"
          :values="item.plug.values" :keyTimes="PLUG_TIMES" calcMode="linear"
          :dur="`${PLUG_DUR}s`" :begin="`${item.plug.delay}s`" repeatCount="indefinite" />
        <template v-for="(p, i) in item.prims" :key="i">
          <template v-if="p.el === 'polygon' && p.glow !== undefined">
            <polygon v-if="!reduce" :class="p.cls" :points="p.points" opacity="0">
              <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.13;0.15;0.54;0.56;1"
                :dur="`${PLUG_DUR}s`" :begin="`${p.glow}s`" repeatCount="indefinite" />
            </polygon>
          </template>
          <polygon v-else-if="p.el === 'polygon'" :class="p.cls" :points="p.points">
            <animate v-if="p.anim && !reduce" attributeName="points" :values="p.anim.values"
              :dur="`${p.anim.dur}s`" repeatCount="indefinite" />
          </polygon>
          <path v-else-if="p.el === 'path'" :class="p.cls" :d="p.d">
            <animate v-if="p.dAnim && !reduce" attributeName="d" :values="p.dAnim.values" :keyTimes="PLUG_TIMES"
              :dur="`${PLUG_DUR}s`" :begin="`${p.dAnim.delay}s`" repeatCount="indefinite" />
          </path>
          <ellipse v-else-if="p.el === 'ellipse'" :class="p.cls" :cx="p.cx" :cy="p.cy" :rx="p.rx" :ry="p.ry" />
          <circle v-else :class="p.cls" :cx="p.cx" :cy="p.cy" :r="p.r">
            <animate v-if="p.blink !== undefined && !reduce" attributeName="opacity" values="1;0.25;1;1"
              keyTimes="0;0.2;0.4;1" dur="1.9s" :begin="`${p.blink}s`" repeatCount="indefinite" />
          </circle>
        </template>
      </g>

      <g
        v-for="l in labels"
        :key="l.key"
        class="iso-label"
        :class="{ 'iso-label--core': l.core }"
      >
        <animateTransform v-if="l.plug && !reduce" attributeName="transform" type="translate"
          :values="l.plug.values" :keyTimes="PLUG_TIMES" calcMode="linear"
          :dur="`${PLUG_DUR}s`" :begin="`${l.plug.delay}s`" repeatCount="indefinite" />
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

/* Devices */
.screen {
  fill: color-mix(in srgb, var(--sapphire-sky) 75%, var(--twilight-indigo));
}
.screen-ui {
  fill: var(--frosted-blue);
  opacity: 0.8;
}
.notch {
  fill: var(--twilight-indigo);
}
.led {
  fill: var(--light-green);
}

/* Person */
.head.t-accent {
  fill: color-mix(in srgb, var(--frosted-blue) 60%, var(--surface));
  stroke: color-mix(in srgb, var(--frosted-blue) 60%, var(--twilight-indigo));
  stroke-width: 0.75;
}
.head-shine {
  fill: #fff;
  opacity: 0.55;
}

/* Revolving door */
.f-left.t-glass {
  fill: color-mix(in srgb, var(--frosted-blue) 22%, transparent);
  stroke: color-mix(in srgb, var(--frosted-blue) 70%, var(--twilight-indigo));
  stroke-width: 0.75;
}
.wing {
  fill: color-mix(in srgb, var(--frosted-blue) 55%, transparent);
  stroke: var(--sapphire-sky);
  stroke-width: 1.2;
}
.post {
  stroke: var(--twilight-indigo);
  stroke-width: 2.2;
  stroke-linecap: round;
}
.glass-edge {
  fill: none;
  stroke: color-mix(in srgb, var(--frosted-blue) 80%, var(--twilight-indigo));
  stroke-width: 1.2;
}

/* Padlock */
.shackle-edge {
  fill: none;
  stroke: #5d6f82;
  stroke-width: 9;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.shackle {
  fill: none;
  stroke: #c3d0dc;
  stroke-width: 5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.f-mid.t-core { fill: #3479c6; }
/* Seams between a rounded body's strips would show as hairlines. */
.lock-side { stroke-width: 0.4; }
.key-plate {
  fill: #c3d0dc;
  stroke: #5d6f82;
  stroke-width: 0.8;
}
.keyhole {
  fill: var(--twilight-indigo);
}

/* Router */
.antenna-tip {
  fill: var(--twilight-indigo);
}
.port {
  fill: var(--twilight-indigo);
  stroke: rgba(255, 255, 255, 0.35);
  stroke-width: 0.6;
}

/* Kernel plugs and sockets */
.pin {
  stroke: #c9a227;
  stroke-width: 2.6;
  stroke-linecap: round;
}
.cable {
  fill: none;
  stroke: var(--text-muted);
  stroke-width: 3;
  stroke-linecap: round;
  opacity: 0.8;
}
.hole {
  stroke: #0b1a30;
  stroke-width: 2.2;
  stroke-linecap: round;
}

.socket {
  fill: #eef4f9;
  stroke: var(--twilight-indigo);
  stroke-width: 0.8;
}
.socket-glow {
  fill: var(--light-green);
  stroke: none;
  filter: drop-shadow(0 0 5px var(--light-green));
}
</style>
