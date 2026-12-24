// See a theme's moving backdrop in a browser, without installing it.
//
//   node tools/preview.mjs night-lake     then open preview.html
//
// It runs the shader's own math in JavaScript, so it is slow and a little soft: the app draws it
// sharp on the graphics card. Add #t=3.7 to the address for one sharp frame at 3.7 seconds.
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const mod = process.argv[2] ?? 'night-lake'
const out = process.argv[3] ?? 'preview.html'
const { SCENE } = await import(pathToFileURL(resolve(mod, 'hooks/scene.js')).href)
const shader = readFileSync(join(mod, 'hooks/sway.ts'), 'utf8')
  .replace(/^import .*$/gm, '')
  .replace(/^export default .*$/gm, '')
  .replace(/: number/g, '')
if (!shader.includes('const alive = picture(')) throw new Error('sway.ts must hold `const alive = picture(p => ...)`')

const page = `<!DOCTYPE html><meta charset="utf-8"><title>Preview: ${mod}</title>
<style>
  body { margin: 0; height: 100vh; overflow: hidden; background: #000; font: 1.05vw/1.5 system-ui, sans-serif; color: #eaf1f7 }
  canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; object-fit: cover }
  .ui > * { position: fixed; box-sizing: border-box }
  .side { left: 0; top: 0; bottom: 0; width: 15.5vw; background: #0d131fbd; backdrop-filter: blur(56px); padding: 5vw 1vw }
  .me { right: 15.8vw; top: 5vw; padding: .5vw .9vw; border-radius: 1vw 1vw .3vw 1vw; background: #1f3a5feb; border: 1px solid #f2c46d80 }
  .reply { left: 32vw; right: 15.8vw; top: 9vw; padding: .8vw 1vw; border-radius: .3vw 1vw 1vw 1vw; background: #0c131fd9; border: 1px solid #ffffff1f }
  .box { left: 31vw; right: 15vw; bottom: 2vw; height: 3vw; border-radius: 1vw; background: #131b29f0 }
</style>
<canvas></canvas>
<div class="ui"><div class="side">Sidebar</div><div class="me">Pesan lu</div><div class="reply">Balasan Claude. Taruh bagian gambar yang penting di celah kiri atau kanan, karena bagian tengah ketutup chat.</div><div class="box"></div></div>
<script type="module">
const svg = ${JSON.stringify(SCENE).replace(/</g, '\\u003c')}
const only = /t=([\\d.]+)/.exec(location.hash)
if (location.hash.includes('bare')) document.querySelector('.ui').remove()
const W = 2000, H = Math.round(2000 * innerHeight / innerWidth), step = only ? 1 : 5
const image = new Image()
image.src = URL.createObjectURL(new Blob([svg.replace('<svg ', '<svg width="' + W + '" height="' + H + '" ')], { type: 'image/svg+xml' }))
await image.decode()
const still = new OffscreenCanvas(W, H).getContext('2d')
still.drawImage(image, 0, 0, W, H)
const px = still.getImageData(0, 0, W, H).data
const { abs, cos, exp, floor, max, min, pow, sin, sqrt } = Math
const clamp = (x, a, b) => min(b, max(a, x)), fract = x => x - floor(x), mix = (a, b, t) => a + (b - a) * t
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const vec2 = (x, y) => ({ x, y }), vec4 = (...c) => c
const size = { x: W, y: H }, pointers = []
const scene = { sample(at) {
  const X = clamp(at.x * W - .5, 0, W - 1.001), Y = clamp((1 - at.y) * H - .5, 0, H - 1.001)
  const x = X | 0, y = Y | 0, a = X - x, b = Y - y, i = (y * W + x) * 4, j = i + W * 4
  const c = n => ((px[i + n] * (1 - a) + px[i + 4 + n] * a) * (1 - b) + (px[j + n] * (1 - a) + px[j + 4 + n] * a) * b) / 255
  return { r: c(0), g: c(1), b: c(2), a: 1 }
} }
const picture = f => f
let time = 0
${shader}
const canvas = document.querySelector('canvas'), w = canvas.width = floor(W / step), h = canvas.height = floor(H / step)
const pen = canvas.getContext('2d'), frame = pen.createImageData(w, h)
const paint = () => {
  for (let j = 0, n = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const c = alive({ point: { x: (i + .5) * step, y: H - (j + .5) * step } })
    for (let k = 0; k < 4; k++) frame.data[n++] = c[k] * 255
  }
  pen.putImageData(frame, 0, 0)
}
if (only) { time = +only[1]; paint(); document.title = 'ready' }
else { const loop = now => { time = now / 1000; paint(); requestAnimationFrame(loop) }; requestAnimationFrame(loop) }
</script>`
writeFileSync(out, page)
console.log(`Open ${resolve(out)} in a browser.`)
