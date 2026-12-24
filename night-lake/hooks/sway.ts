// The still picture, brought to life. This runs once for every pixel of every frame, on the
// graphics card. Two tricks do everything here:
//   1. read the picture from a slightly different place (x, y): that part moves
//   2. make the color brighter or darker over time: that part glows
// Keep changes slow. Nothing may flash more than three times a second.
import { clamp, exp, floor, fract, max, picture, pointers, scene, shader, sin, size, smoothstep, time, vec2, vec4 } from 'claude-code/shader'

// How much a place belongs to a moving part: 1 at its middle (cx, cy), fading to 0 around it.
const part = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => {
  const a = (x - cx) / rx
  const b = (y - cy) / ry
  return exp(-(a * a + b * b))
}

// A number between 0 and 1 that looks random but is always the same for the same place.
const grain = (a: number, b: number) => fract(sin(a * 127.1 + b * 311.7) * 43758.5453)

const alive = picture(p => {
  // The picture's own units, as in its viewBox: x from 0 to 4000, y down from 0 to 2560.
  const k = max(size.x / 4000, size.y / 2560)
  const x = (p.point.x - size.x / 2) / k + 2000
  const y = 1280 - (p.point.y - size.y / 2) / k
  const t = time

  // Water: below the shore, rows slide sideways, more so the nearer they are. The trees on the
  // right stand in front of it, so it stops before them.
  const near = smoothstep(1660, 2560, y)
  const boat = part(x, y, 960, 1890, 260, 170)
  const water = smoothstep(1650, 1700, y) * smoothstep(3250, 3050, x) * (1 - boat)
  const wave = sin(y * 0.045 - t * 1.5 + x * 0.002) + 0.6 * sin(y * 0.021 + t * 0.9 - x * 0.004)

  // The boat rocks as one piece.
  const sx = x + water * (5 + 16 * near) * wave + boat * 7 * sin(t * 0.8)
  const sy = y + boat * 9 * sin(t * 1.1 + 1)
  const c = scene.sample(vec2(((sx - 2000) * k) / size.x + 0.5, ((1280 - sy) * k) / size.y + 0.5))

  // Stars: only bright spots in the sky, each square of sky on its own clock.
  const far = ((x - 960) * (x - 960) + (y - 560) * (y - 560)) / 1000000
  const sky = smoothstep(1250, 1050, y) * smoothstep(0.05, 0.12, far)
  const seed = grain(floor(x / 90), floor(y / 90))
  const star = sky * smoothstep(0.45, 0.7, c.g) * (0.35 + 0.35 * sin(t * (0.6 + seed) + seed * 50))

  // A soft halo breathes around the moon and the lantern.
  const moon = part(x, y, 960, 560, 520, 520) * (0.05 + 0.03 * sin(t * 0.6))
  const lamp = part(x, y, 1060, 1800, 170, 170) * (0.16 + 0.06 * sin(t * 1.7) + 0.03 * sin(t * 2.9))

  // Fireflies: one to a square, on a sheet that drifts up along the shore.
  const gx = x / 420
  const gy = (y + t * 26) / 420
  const own = grain(floor(gx), floor(gy))
  const mx = fract(gx) - 0.5 - 0.3 * sin(own * 40 + t * 0.4)
  const my = fract(gy) - 0.5 - 0.3 * sin(own * 70 + t * 0.3)
  const fly = exp(-(mx * mx + my * my) * 4200) * (0.4 + 0.4 * sin(t * (0.8 + own) + own * 50)) * smoothstep(0.4, 0.55, own) * smoothstep(1250, 1650, y)

  // The mouse carries a faint light.
  let hand = 0
  for (const q of pointers) {
    const qx = (p.point.x - q.at.x) / 170
    const qy = (p.point.y - q.at.y) / 170
    hand += 0.07 * exp(-(qx * qx + qy * qy))
  }

  const dim = 1 - star
  return vec4(
    clamp(c.r * dim + moon * 0.8 + lamp + fly + hand, 0, 1),
    clamp(c.g * dim + moon * 0.9 + lamp * 0.65 + fly * 0.85 + hand, 0, 1),
    clamp(c.b * dim + star * 0.2 + moon + lamp * 0.25 + fly * 0.4 + hand, 0, 1),
    1,
  )
})

export default shader({ fps: 30, passes: [alive] })
