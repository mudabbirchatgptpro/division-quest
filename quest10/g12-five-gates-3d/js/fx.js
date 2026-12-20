// Particle pool: one additive THREE.Points object, soft round sprites, CPU simulated.
import * as THREE from 'three';

const VERT = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
varying float vA; varying vec3 vC; uniform float uScale;
void main(){ vA=aAlpha; vC=aColor; vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_PointSize=aSize*uScale/max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }`;
const FRAG = `
varying float vA; varying vec3 vC;
void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p)*2.0; if(d>1.0) discard;
  float a=pow(1.0-d,1.6)*vA; gl_FragColor=vec4(vC,a); }`;

export class Particles {
  constructor(scene, max = 2600) {
    this.max = max; this.n = 0; this.cursor = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    this.c0 = new Float32Array(max * 3); this.c1 = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    this.uniforms = { uScale: { value: 600 } };
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 10;
    scene.add(this.points); this.geo = g;
    for (let i = 0; i < max; i++) { this.life[i] = 0; this.alpha[i] = 0; this.size[i] = 0; this.pos[i * 3 + 1] = -999; }
    this._c = new THREE.Color();
  }
  // o: {x,y,z, vx,vy,vz, life, s0,s1, c0,c1 (hex), grav, drag}
  emit(o) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = o.x; this.pos[i * 3 + 1] = o.y; this.pos[i * 3 + 2] = o.z;
    this.vel[i * 3] = o.vx || 0; this.vel[i * 3 + 1] = o.vy || 0; this.vel[i * 3 + 2] = o.vz || 0;
    this.life[i] = this.maxLife[i] = o.life || 1; this.s0[i] = o.s0 == null ? 0.3 : o.s0; this.s1[i] = o.s1 == null ? 0 : o.s1;
    this.grav[i] = o.grav || 0; this.drag[i] = o.drag || 0;
    this._c.set(o.c0 == null ? 0xffffff : o.c0); this.c0[i * 3] = this._c.r; this.c0[i * 3 + 1] = this._c.g; this.c0[i * 3 + 2] = this._c.b;
    this._c.set(o.c1 == null ? (o.c0 == null ? 0xffffff : o.c0) : o.c1); this.c1[i * 3] = this._c.r; this.c1[i * 3 + 1] = this._c.g; this.c1[i * 3 + 2] = this._c.b;
  }
  burst(x, y, z, n, o) {
    o = o || {};
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), sp = (o.speed || 4) * (0.35 + Math.random() * 0.65);
      this.emit({ x, y, z, vx: Math.cos(a) * r * sp, vy: u * sp * (o.up == null ? 1 : o.up) + (o.lift || 0), vz: Math.sin(a) * r * sp,
        life: (o.life || 0.8) * (0.6 + Math.random() * 0.6), s0: (o.size || 0.4) * (0.6 + Math.random() * 0.8), s1: 0,
        c0: o.c0, c1: o.c1, grav: o.grav == null ? 6 : o.grav, drag: o.drag == null ? 1.5 : o.drag });
    }
  }
  update(dt, scale) {
    this.uniforms.uScale.value = scale;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { if (this.alpha[i] !== 0) { this.alpha[i] = 0; this.size[i] = 0; } continue; }
      this.life[i] -= dt; const l = this.life[i];
      if (l <= 0) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      const t = 1 - l / this.maxLife[i], k = Math.max(0, 1 - this.drag[i] * dt);
      const j = i * 3;
      this.vel[j] *= k; this.vel[j + 1] = this.vel[j + 1] * k - this.grav[i] * dt; this.vel[j + 2] *= k;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      this.alpha[i] = Math.min(1, t * 12) * (1 - t * t);
      this.col[j] = this.c0[j] + (this.c1[j] - this.c0[j]) * t; this.col[j + 1] = this.c0[j + 1] + (this.c1[j + 1] - this.c0[j + 1]) * t; this.col[j + 2] = this.c0[j + 2] + (this.c1[j + 2] - this.c0[j + 2]) * t;
    }
    const a = this.geo.attributes; a.position.needsUpdate = a.aColor.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
  }
}

// Soft glow texture for sprites (flames, orbs)
export function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
