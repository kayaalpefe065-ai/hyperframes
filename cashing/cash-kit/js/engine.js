// Cashing production engine (reusable): renderer at full 1080x1920, soft env light,
// gentle bloom, colour grade, shot system, captions and overlay helpers.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export const D = THREE.MathUtils.degToRad;
export const clamp = THREE.MathUtils.clamp;
export const lerp = THREE.MathUtils.lerp;
export const ss = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeIO = (x) => {
  x = clamp(x, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeO = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
export const easeBack = (x) => {
  x = clamp(x, 0, 1);
  const c1 = 1.70158,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
// deterministic handheld drift (no randomness)
export const hand = (t, amp) =>
  V(
    Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.1 + 1) * 0.4,
    Math.sin(t * 1.3 + 2) * 0.5 + Math.sin(t * 2.7) * 0.3,
    Math.sin(t * 1.1 + 4) * 0.3,
  ).multiplyScalar(amp);

export function createEngine({
  W = 1080,
  H = 1920,
  RS = 1,
  ao = false,
  dof = false,
  vsm = false,
} = {}) {
  const canvas = document.getElementById("gl");
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(Math.round(W * RS), Math.round(H * RS), false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = vsm ? THREE.VSMShadowMap : THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / H, 0.03, 400);
  const pm = new THREE.PMREMGenerator(renderer);
  const envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.35;

  const rtSize = [Math.round(W * RS), Math.round(H * RS)];
  const target = new THREE.WebGLRenderTarget(rtSize[0], rtSize[1], {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(1);
  composer.setSize(rtSize[0], rtSize[1]);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null,
    bokeh = null;
  if (ao) {
    gtao = new GTAOPass(scene, camera, rtSize[0], rtSize[1]);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = 0.85;
    gtao.updateGtaoMaterial({
      radius: 0.35,
      distanceExponent: 1.6,
      thickness: 1.2,
      scale: 1.0,
      samples: 12,
    });
    gtao.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 6,
      rings: 2,
      samples: 8,
    });
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(Math.round(rtSize[0] / 2), Math.round(rtSize[1] / 2)),
    0.28,
    0.6,
    1.15,
  );
  composer.addPass(bloom);
  if (dof) {
    bokeh = new BokehPass(scene, camera, { focus: 1.5, aperture: 0.004, maxblur: 0.008 });
    composer.addPass(bokeh);
  }
  const grade = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uSat: { value: 1.08 },
      uCon: { value: 1.04 },
      uBright: { value: 1 },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uVig: { value: 0.28 },
      uFlash: { value: 0 },
      uTime: { value: 0 },
      uLift: { value: new THREE.Color(0.004, 0.002, 0.012) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat,uCon,uBright,uVig,uFlash,uTime; uniform vec3 uTint,uLift; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453+uTime*7.0); }
      void main(){ vec4 c=texture2D(tDiffuse,vUv); vec3 col=c.rgb*uBright*uTint;
        float l=dot(col,vec3(0.2126,0.7152,0.0722)); col=mix(vec3(l),col,uSat);
        col=(col-0.5)*uCon+0.5; col+=uLift*(1.0-l);
        float v=1.0-uVig*smoothstep(0.2,0.8,length((vUv-0.5)*vec2(1.0,1.1)));
        col*=v; col=mix(col, vec3(0.85,0.9,1.0), uFlash); col+=(hash(vUv*1200.0)-0.5)*0.012;
        gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);} `,
  });
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  return { renderer, scene, camera, composer, bloom, grade, gtao, bokeh, W, H };
}

// shots: [{t0,t1,cam:(u,t)=>({pos,look,fov,roll}), set:(t,u)=>void}]
export function applyShot(engine, shots, t) {
  let si = shots.findIndex((s) => t >= s.t0 && t < s.t1);
  if (si < 0) si = t < shots[0].t0 ? 0 : shots.length - 1;
  const s = shots[si];
  const u = clamp((t - s.t0) / (s.t1 - s.t0), 0, 1);
  const cam = window.__camOverride ? window.__camOverride(t) : s.cam(u, t);
  const c = engine.camera;
  c.position.copy(cam.pos);
  c.fov = cam.fov ?? 40;
  c.updateProjectionMatrix();
  c.up.set(0, 1, 0);
  c.lookAt(cam.look);
  if (cam.roll) c.rotateZ(cam.roll);
  return { si, s, u };
}

// ---------- captions ----------
// WORDS: [[text,start,end]]; key: Map(bareWord -> "b"|"v"); phrases of max 3 words, broken at punctuation
export function buildPhrases(WORDS, maxW = 3) {
  const P = [];
  let cur = [];
  WORDS.forEach((w, i) => {
    cur.push(i);
    const end = /[.,!?:]$/.test(w[0]);
    const gap = i + 1 < WORDS.length ? WORDS[i + 1][1] - w[2] : 9;
    if (end || cur.length >= maxW || gap > 0.35) {
      P.push(cur);
      cur = [];
    }
  });
  if (cur.length) P.push(cur);
  // avoid single tiny trailing word phrases: merge 1-word phrase of <=3 letters with next
  for (let i = 0; i < P.length - 1; i++) {
    const w = WORDS[P[i][0]][0];
    if (
      P[i].length === 1 &&
      w.replace(/[^\p{L}]/gu, "").length <= 3 &&
      !/[.,!?:]$/.test(w) &&
      P[i + 1].length < maxW
    ) {
      P[i + 1] = P[i].concat(P[i + 1]);
      P.splice(i, 1);
    }
  }
  return P;
}

export function makeCaptioner(el, WORDS, KEY, opt = {}) {
  const P = buildPhrases(WORDS, opt.maxWords || 3);
  let last = "";
  return (t) => {
    let pi = -1;
    for (let i = 0; i < P.length; i++) {
      const a = WORDS[P[i][0]][1] - 0.06;
      const next = i + 1 < P.length ? WORDS[P[i + 1][0]][1] - 0.06 : 1e9;
      const b = Math.min(WORDS[P[i][P[i].length - 1]][2] + 0.4, next);
      if (t >= a && t < b) pi = i;
    }
    let html = "";
    let pop = 1;
    if (pi >= 0) {
      const ph = P[pi];
      pop = easeO((t - WORDS[ph[0]][1] + 0.06) / 0.13);
      html = ph
        .map((j) => {
          const [w, s] = WORDS[j];
          const bare = w.replace(/[.,!?:]/g, "");
          const k = KEY.get(bare);
          const cls = k ? (k === "b" ? "kb" : "kv") : "";
          return `<span class="w ${cls}${t >= s - 0.03 ? " on" : ""}">${w}</span>`;
        })
        .join(" ");
    }
    if (html !== last) {
      el.innerHTML = html;
      last = html;
    }
    el.style.transform = `translate(-50%, 0) scale(${0.88 + 0.12 * pop})`;
    el.style.opacity = pi >= 0 ? 1 : 0;
  };
}

// canvas text texture (for in-world labels / cards)
export function textTexture(
  lines,
  {
    w = 512,
    h = 256,
    bg = null,
    color = "#ffffff",
    font = "900 72px Montserrat",
    radius = 40,
    stroke = null,
    glow = null,
  } = {},
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (bg) {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(6, 6, w - 12, h - 12, radius);
    g.fill();
  }
  g.font = font;
  {
    // shrink the font until the longest line fits
    const L0 = Array.isArray(lines) ? lines : [lines];
    let px = parseInt(font.match(/(\d+)px/)[1], 10);
    while (px > 12 && Math.max(...L0.map((s) => g.measureText(s).width)) > w * 0.86) {
      px -= 2;
      g.font = font.replace(/\d+px/, px + "px");
    }
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  const L = Array.isArray(lines) ? lines : [lines];
  const lh = h / (L.length + 0.6);
  L.forEach((s, i) => {
    const y = h / 2 + (i - (L.length - 1) / 2) * lh;
    if (glow) {
      g.shadowColor = glow;
      g.shadowBlur = 24;
    }
    if (stroke) {
      g.lineWidth = 12;
      g.strokeStyle = stroke;
      g.lineJoin = "round";
      g.strokeText(s, w / 2, y);
    }
    g.fillStyle = color;
    g.fillText(s, w / 2, y);
    g.shadowBlur = 0;
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
