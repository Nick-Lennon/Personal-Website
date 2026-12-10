import * as THREE from 'three'
import portraitUrl from './assets/portrait.webp'

/**
 * TransmissionEngine
 *  pass 1 — the portrait photo, framed by scroll, swayed by drag and rippled by clicks,
 *           rendered into a lower-resolution target (adaptive: drops resolution if frames get slow).
 *  pass 2 — the scene is re-drawn as a grid of monospace glyphs sampled from a runtime
 *           glyph atlas. A circular "decoder lens" around the pointer shows the true render
 *           with chromatic aberration; a click sends a scrambling shockwave through the grid.
 */

export const GLYPH_SETS = {
  ascii: ' .:-=+*oxX#%@',
  binary: ' .·:01',
  blocks: ' ·░▒▓█',
} as const
export type GlyphSet = keyof typeof GLYPH_SETS

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const SCENE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPhoto;
uniform vec2 uPhotoSize;
uniform float uPhotoReady;
uniform vec2 uRes;
uniform float uTime;
uniform float uBloom;
uniform float uYaw;
uniform float uPitch;
uniform float uPulse;
varying vec2 vUv;

float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

// The portrait as straight-alpha colour, 0 outside the image
vec4 photo(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  vec4 c = texture2D(uPhoto, uv);
  c.a *= smoothstep(0.0, 0.08, uv.y);                       // soften the crop at the shoulders
  return c;
}

void main() {
  vec2 frag = vUv * uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = (frag - 0.5 * uRes) / uRes.y;                  // y spans -0.5..0.5

  // background: deep, faintly lit (same as the original lily scene)
  vec3 col = vec3(0.012, 0.014, 0.011) + 0.03 * vec3(0.8, 0.9, 0.6) * (1.0 - length(p));

  // scroll "camera lift" (pitch) pulls back from a close crop on the face to the whole portrait
  float k = smoothstep(0.28, 1.18, uPitch);
  float ia = uPhotoSize.x / uPhotoSize.y;
  float zoom = mix(1.0, 0.92, k) * (1.0 + 0.006 * sin(uTime * 0.8));
  float hgt = min(zoom, 0.94 * aspect / ia * mix(1.25, 1.0, k));
  vec2 focus = mix(vec2(0.57, 0.54), vec2(0.5, 0.5), k);   // image point held at screen centre

  // drag (yaw) becomes a gentle sideways sway with a slight lean
  float sway = sin(uYaw);
  p.x -= sway * 0.03;
  float lean = sway * 0.025;
  p = vec2(cos(lean) * p.x - sin(lean) * p.y, sin(lean) * p.x + cos(lean) * p.y);

  // click pulse: a ripple through the picture
  float r = length(p);
  p += (p / max(r, 1e-3)) * sin(r * 38.0 - uTime * 18.0) * 0.006 * uPulse;

  vec2 uv = p / vec2(hgt * ia, hgt) + focus;
  vec4 img = photo(uv) * uPhotoReady;

  // lime rim along the silhouette, like the lily's pearl rim
  vec2 px = 2.5 / uPhotoSize;
  float aMin = min(min(photo(uv + vec2(px.x, 0.0)).a, photo(uv - vec2(px.x, 0.0)).a),
                   min(photo(uv + vec2(0.0, px.y)).a, photo(uv - vec2(0.0, px.y)).a)) * uPhotoReady;
  float rim = clamp(img.a - aMin, 0.0, 1.0);

  // bloom reads as exposure: the signal starts faint and comes up as you scroll
  vec3 tone = clamp((img.rgb - 0.42) * mix(1.4, 1.05, uBloom) + 0.42, 0.0, 1.0) * mix(0.78, 1.04, uBloom);
  col = mix(col, tone, img.a);
  col += rim * vec3(0.84, 0.94, 0.42) * 0.55;

  col += (hash21(frag + fract(uTime)) - 0.5) * 0.015;
  gl_FragColor = vec4(col, 1.0);
}`

const ASCII_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uAtlas;
uniform vec2 uRes;
uniform float uGlyphs;
uniform float uCell;
uniform vec2 uPointer;
uniform float uGlowR;
uniform vec2 uLensC;
uniform float uLensR;
uniform float uRing;
uniform float uRingAmp;
uniform float uTime;
uniform float uFlicker;
uniform vec3 uInk;
uniform vec3 uAccent;
varying vec2 vUv;

float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 cs = vec2(uCell * 0.62, uCell);
  vec2 cell = floor(frag / cs);
  vec2 center = (cell + 0.5) * cs;
  vec2 local = fract(frag / cs);

  vec3 sc = texture2D(uScene, center / uRes).rgb;
  float lum = dot(sc, vec3(0.299, 0.587, 0.114));
  lum = smoothstep(0.05, 0.95, lum);

  float dp = length(center - uPointer);
  float glow = uGlowR > 0.0 ? smoothstep(uGlowR * 2.2, uGlowR * 0.6, dp) : 0.0;
  float ring = exp(-pow((dp - uRing) / (uCell * 4.0), 2.0)) * uRingAmp;

  float tick = floor(uTime * 14.0);
  float h = hash21(cell + tick * 0.37);
  float scramble = step(1.0 - clamp(ring * 0.95 + uFlicker * lum * 0.08, 0.0, 1.0), h);

  float idx = floor(clamp(lum + glow * 0.1, 0.0, 1.0) * (uGlyphs - 1.0) + 0.5);
  float rnd = 1.0 + floor(hash21(cell * 1.7 + tick) * (uGlyphs - 1.0));
  idx = mix(idx, rnd, scramble);

  vec2 auv = vec2((idx + local.x) / uGlyphs, local.y);
  float g = texture2D(uAtlas, auv).r;
  float heat = clamp(glow * 0.75 + ring * 1.2 + scramble * 0.6, 0.0, 1.0);
  vec3 tint = mix(uInk, uAccent, heat);
  tint = mix(tint, sc * 1.25, 0.18);                       // keep a trace of the real colour
  vec3 col = tint * g * (0.28 + lum * 0.95 + glow * 0.25);

  // decoder lens: the true render, with chromatic aberration near the rim
  vec2 lv = frag - uLensC;
  float ld = length(lv);
  if (uLensR > 0.5) {
    float inside = 1.0 - smoothstep(uLensR - 1.5, uLensR + 1.5, ld);
    vec2 dir = lv / max(ld, 1e-3);
    float edge = smoothstep(uLensR * 0.55, uLensR, ld);
    vec2 uv = frag / uRes;
    vec2 off = dir * edge * 6.0 / uRes;
    vec3 real = vec3(texture2D(uScene, uv - off).r, texture2D(uScene, uv).g, texture2D(uScene, uv + off).b);
    col = mix(col, real, inside);
    float rim = smoothstep(1.6, 0.0, abs(ld - uLensR));
    col += uAccent * rim * 0.7;
  }

  // CRT whisper: faint scanlines + vignette
  col *= 0.94 + 0.06 * sin(frag.y * 1.6);
  vec2 q = frag / uRes - 0.5;
  col *= 1.0 - dot(q, q) * 0.9;
  gl_FragColor = vec4(col, 1.0);
}`

export type EngineStats = { fps: number; scale: number; cell: number }

export class TransmissionEngine {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad: THREE.Mesh
  private sceneRT: THREE.WebGLRenderTarget
  private sceneMat: THREE.ShaderMaterial
  private asciiMat: THREE.ShaderMaterial
  private atlas: THREE.CanvasTexture | null = null
  private photo: THREE.Texture
  private raf = 0
  private running = false
  private start = performance.now()
  private last = performance.now()
  private frameTimes: number[] = []
  private dpr = 1
  private w = 1
  private h = 1
  private scale = 0.75 // scene resolution relative to CSS pixels
  private maxScale = 1
  private staticMode = false
  private dirty = true
  private font: string

  // inputs (CSS px unless noted), smoothed internally
  state = {
    bloom: 0.3,
    yaw: 0.6,
    pitch: 0.28,
    cell: 16, // CSS px
    lensR: 0, // target lens radius (CSS px)
    decode: 0, // 0..1 lens grows to fill the screen
  }
  private pointer = { x: -9999, y: -9999, sx: -9999, sy: -9999, r: 0 }
  private ring = { r: 0, amp: 0 }
  private pulse = 0
  private autoYaw = 0
  stats: EngineStats = { fps: 60, scale: 0.75, cell: 16 }

  constructor(private canvas: HTMLCanvasElement, opts: { font: string }) {
    this.font = opts.font
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.sceneRT = new THREE.WebGLRenderTarget(2, 2, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    })
    this.sceneMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: SCENE_FRAG,
      uniforms: {
        uRes: { value: new THREE.Vector2(2, 2) },
        uTime: { value: 0 },
        uBloom: { value: 0.3 },
        uYaw: { value: 0 },
        uPitch: { value: 0.3 },
        uPulse: { value: 0 },
        uPhoto: { value: null },
        uPhotoSize: { value: new THREE.Vector2(1, 1) },
        uPhotoReady: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    })
    this.asciiMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: ASCII_FRAG,
      uniforms: {
        uScene: { value: this.sceneRT.texture },
        uAtlas: { value: null },
        uRes: { value: new THREE.Vector2(2, 2) },
        uGlyphs: { value: 1 },
        uCell: { value: 16 },
        uPointer: { value: new THREE.Vector2(-9999, -9999) },
        uGlowR: { value: 0 },
        uLensC: { value: new THREE.Vector2() },
        uLensR: { value: 0 },
        uRing: { value: 0 },
        uRingAmp: { value: 0 },
        uTime: { value: 0 },
        uFlicker: { value: 1 },
        uInk: { value: new THREE.Vector3(0.91, 0.9, 0.84) },
        uAccent: { value: new THREE.Vector3(0.84, 0.94, 0.42) },
      },
      depthTest: false,
      depthWrite: false,
    })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.asciiMat)
    this.scene.add(this.quad)
    this.setGlyphs('ascii')
    this.photo = new THREE.TextureLoader().load(portraitUrl, (tex) => {
      const img = tex.image as HTMLImageElement
      this.sceneMat.uniforms.uPhotoSize.value.set(img.width, img.height)
      this.sceneMat.uniforms.uPhotoReady.value = 1
      this.dirty = true
    })
    this.photo.minFilter = THREE.LinearMipmapLinearFilter
    this.photo.magFilter = THREE.LinearFilter
    this.sceneMat.uniforms.uPhoto.value = this.photo
  }

  /** Build the glyph atlas: one row of cells, white glyphs on black. */
  setGlyphs(set: GlyphSet) {
    const chars = [...GLYPH_SETS[set]]
    const cw = 40
    const ch = 64
    const c = document.createElement('canvas')
    c.width = cw * chars.length
    c.height = ch
    const g = c.getContext('2d')!
    g.fillStyle = '#000'
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `500 50px ${this.font}`
    chars.forEach((chr, i) => g.fillText(chr, i * cw + cw / 2, ch / 2 + 2))
    this.atlas?.dispose()
    this.atlas = new THREE.CanvasTexture(c)
    this.atlas.minFilter = THREE.LinearFilter
    this.atlas.magFilter = THREE.LinearFilter
    this.atlas.generateMipmaps = false
    this.asciiMat.uniforms.uAtlas.value = this.atlas
    this.asciiMat.uniforms.uGlyphs.value = chars.length
    this.dirty = true
  }

  resize(w: number, h: number) {
    this.w = Math.max(1, w)
    this.h = Math.max(1, h)
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.maxScale = w < 700 ? 0.75 : 1
    this.scale = Math.min(this.scale, this.maxScale)
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(this.w, this.h, false)
    this.asciiMat.uniforms.uRes.value.set(this.w * this.dpr, this.h * this.dpr)
    this.sizeSceneTarget()
    this.dirty = true
  }

  private sizeSceneTarget() {
    const sw = Math.max(2, Math.round(this.w * this.scale))
    const sh = Math.max(2, Math.round(this.h * this.scale))
    this.sceneRT.setSize(sw, sh)
    this.sceneMat.uniforms.uRes.value.set(sw, sh)
  }

  setStatic(v: boolean) {
    this.staticMode = v
    this.asciiMat.uniforms.uFlicker.value = v ? 0 : 1
    this.dirty = true
  }

  setState(s: Partial<TransmissionEngine['state']>) {
    Object.assign(this.state, s)
    this.dirty = true
  }

  setPointer(x: number, y: number, active: boolean) {
    this.pointer.x = x
    this.pointer.y = y
    if (this.pointer.sx < -999) {
      this.pointer.sx = x
      this.pointer.sy = y
    }
    this.state.lensR = active ? (this.w < 700 ? 88 : 128) : 0
    this.dirty = true
  }

  /** Drag-to-turn: yaw offset in radians. */
  nudgeYaw(dx: number) {
    this.state.yaw += dx
    this.dirty = true
  }

  pulseAt(x: number, y: number) {
    this.pointer.x = x
    this.pointer.y = y
    this.ring.r = 0
    this.ring.amp = 1
    this.pulse = 1
    this.dirty = true
  }

  private frame(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    const t = (now - this.start) / 1000

    // adaptive resolution: watch the last 40 frames
    this.frameTimes.push(dt)
    if (this.frameTimes.length > 40) {
      const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length
      this.frameTimes.length = 0
      this.stats.fps = Math.round(1 / Math.max(avg, 1e-3))
      if (!this.staticMode) {
        if (avg > 0.021 && this.scale > 0.5) {
          this.scale = Math.max(0.5, this.scale - 0.08)
          this.sizeSceneTarget()
        } else if (avg < 0.0135 && this.scale < this.maxScale) {
          this.scale = Math.min(this.maxScale, this.scale + 0.04)
          this.sizeSceneTarget()
        }
      }
      this.stats.scale = this.scale
    }

    const ease = this.staticMode ? 1 : 1 - Math.pow(0.001, dt) // frame-rate independent smoothing
    const p = this.pointer
    p.sx += (p.x - p.sx) * ease
    p.sy += (p.y - p.sy) * ease
    p.r += (this.state.lensR - p.r) * (this.staticMode ? 1 : 1 - Math.pow(0.02, dt))
    if (!this.staticMode) this.autoYaw += dt * 0.12
    this.ring.r += dt * Math.max(this.w, this.h) * 0.55
    this.ring.amp *= Math.pow(0.3, dt)
    this.pulse *= Math.pow(0.12, dt)

    const s = this.sceneMat.uniforms
    s.uTime.value = this.staticMode ? 0 : t
    s.uBloom.value = this.state.bloom
    s.uYaw.value = this.state.yaw + this.autoYaw
    s.uPitch.value = this.state.pitch
    s.uPulse.value = this.pulse

    const d = this.dpr
    const decode = this.state.decode
    const diag = Math.hypot(this.w, this.h)
    const cx = p.sx < -999 ? this.w / 2 : p.sx
    const cy = p.sy < -999 ? this.h / 2 : p.sy
    const lensX = cx + (this.w / 2 - cx) * decode
    const lensY = cy + (this.h / 2 - cy) * decode
    const lensR = p.r + (diag * 0.6 - p.r) * decode

    const a = this.asciiMat.uniforms
    a.uTime.value = this.staticMode ? 0 : t
    a.uCell.value = this.state.cell * d
    a.uPointer.value.set(p.sx * d, (this.h - p.sy) * d)
    a.uGlowR.value = p.r * d
    a.uLensC.value.set(lensX * d, (this.h - lensY) * d)
    a.uLensR.value = lensR * d
    a.uRing.value = this.ring.r * d
    a.uRingAmp.value = this.ring.amp
    this.stats.cell = this.state.cell

    this.quad.material = this.sceneMat
    this.renderer.setRenderTarget(this.sceneRT)
    this.renderer.render(this.scene, this.camera)
    this.quad.material = this.asciiMat
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.scene, this.camera)
    this.dirty = false
  }

  private loop = (now: number) => {
    if (!this.running) return
    const settling = Math.abs(this.pointer.r - this.state.lensR) > 0.5 || this.ring.amp > 0.01
    if (!this.staticMode || this.dirty || settling) this.frame(now)
    else this.last = now
    this.raf = requestAnimationFrame(this.loop)
  }

  play() {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.loop)
  }

  pause() {
    this.running = false
    cancelAnimationFrame(this.raf)
  }

  dispose() {
    this.pause()
    this.sceneRT.dispose()
    this.sceneMat.dispose()
    this.asciiMat.dispose()
    this.atlas?.dispose()
    this.photo.dispose()
    this.quad.geometry.dispose()
    this.renderer.dispose()
  }
}
