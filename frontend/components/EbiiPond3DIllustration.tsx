"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import styles from "./EbiiPond3DIllustration.module.css";

type ViewMode = "p" | "d";

interface LabelItem {
  o: THREE.Object3D;
  e: HTMLDivElement;
  mode: ViewMode;
}

interface FaunaItem {
  o: THREE.Group;
  t: "f" | "s";
  i: number;
}

const OFFSETS = {
  cap: 2.6,
  rack: 1.7,
  probes: 1,
  top: -2.8,
  pil: -4.2,
  bot: -5.6,
} as const;

const TP: [number, number, number][] = [
  [0, 0.02, 0.02],
  [0.03, 0.1, 0.08],
  [0.08, 0.22, 0.17],
  [0.15, 0.34, 0.28],
  [0.25, 0.41, 0.36],
  [0.35, 0.42, 0.4],
  [0.5, 0.38, 0.38],
  [0.65, 0.3, 0.3],
  [0.8, 0.2, 0.2],
  [0.92, 0.13, 0.13],
  [1, 0.11, 0.11],
];

function prof(u: number): [number, number] {
  const clamped = Math.min(1, u);
  let k = 0;
  while (k < TP.length - 2 && clamped > TP[k + 1][0]) k++;
  const a = TP[k];
  const b = TP[k + 1];
  const t = (clamped - a[0]) / (b[0] - a[0]);
  const s = t * t * (3 - 2 * t);
  return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
}

function bpt(u: number, th: number): [number, number, number] {
  const p = prof(u);
  const sn = Math.sin(th);
  return [1 - 2 * u, sn >= 0 ? p[0] * sn : p[1] * sn, 0.5 * (p[0] + p[1]) * 0.45 * Math.cos(th)];
}

export default function EbiiPond3DIllustration() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelsRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<ViewMode>("p");
  const [exploded, setExploded] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);

  const setSceneModeRef = useRef<((m: ViewMode, explode: boolean) => void) | null>(null);
  const showLabelsRef = useRef(showLabels);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    showLabelsRef.current = showLabels;
  }, [showLabels]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
      controlsRef.current.autoRotateSpeed = 1.2;
    }
  }, [autoRotate]);

  useEffect(() => {
    const root = rootRef.current;
    const cv = canvasRef.current;
    const lbls = labelsRef.current;
    if (!root || !cv || !lbls) return;

    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    const controls = new OrbitControls(camera, cv);
    controls.enableDamping = true;
    controls.minDistance = 4;
    controls.maxDistance = 45;
    controls.maxPolarAngle = Math.PI * 0.6;
    controlsRef.current = controls;

    let width = root.clientWidth || 640;
    let height = root.clientHeight || 430;
    let bgOn = false;
    let bgT: THREE.CanvasTexture | null = null;

    const isDark = () => {
      const t = document.documentElement.getAttribute("data-theme");
      return (
        t === "dark" ||
        (t !== "light" && !!window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches)
      );
    };

    const mkBg = () => {
      const d = isDark();
      const w = Math.max(320, Math.round(width * 0.6));
      const h = Math.max(240, Math.round(height * 0.6));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const x = c.getContext("2d");
      if (x) {
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, d ? "#14384f" : "#d4eaf1");
        g.addColorStop(0.7, d ? "#0a2236" : "#a9cfda");
        g.addColorStop(1, d ? "#06131f" : "#86b4c2");
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);

        const hl = x.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, Math.max(w, h) * 0.55);
        hl.addColorStop(0, d ? "rgba(63,216,192,.10)" : "rgba(255,255,255,.35)");
        hl.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = hl;
        x.fillRect(0, 0, w, h);

        x.fillStyle = d ? "rgba(140,220,230,.05)" : "rgba(255,255,255,.18)";
        [
          [0.12, 0.07],
          [0.3, 0.05],
          [0.72, 0.08],
          [0.9, 0.06],
        ].forEach((r) => {
          x.beginPath();
          x.moveTo(w * r[0], 0);
          x.lineTo(w * (r[0] + r[1]), 0);
          x.lineTo(w * (r[0] + r[1] + 0.18), h);
          x.lineTo(w * (r[0] + 0.04), h);
          x.fill();
        });

        let sd = 7;
        const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 46; i++) {
          const nx = rnd();
          const ny = rnd();
          const r = (0.006 + rnd() * 0.022) * Math.min(w, h) * 1.6;
          if (Math.abs(nx - 0.5) < 0.3 && Math.abs(ny - 0.5) < 0.34) continue;
          x.strokeStyle = d ? "rgba(160,225,235,.16)" : "rgba(255,255,255,.5)";
          x.fillStyle = d ? "rgba(120,210,225,.05)" : "rgba(255,255,255,.14)";
          x.lineWidth = 1.2;
          x.beginPath();
          x.arc(nx * w, ny * h, r, 0, 6.3);
          x.fill();
          x.stroke();
        }

        x.fillStyle = d ? "rgba(10,40,30,.55)" : "rgba(70,120,80,.35)";
        x.beginPath();
        x.moveTo(0, h);
        for (let i = 0; i <= 40; i++) {
          const px = (i / 40) * w;
          x.lineTo(px, h - h * (0.03 + 0.025 * Math.abs(Math.sin(i * 2.7) + Math.sin(i * 1.3))));
        }
        x.lineTo(w, h);
        x.fill();
      }
      if (bgT) bgT.dispose();
      bgT = new THREE.CanvasTexture(c);
      return bgT;
    };

    const applyBg = () => {
      const bg = getComputedStyle(root).getPropertyValue("--bg").trim() || "#0a1827";
      scene.background = bgOn ? mkBg() : new THREE.Color(bg);
    };

    const applyTheme = () => {
      const bg = getComputedStyle(root).getPropertyValue("--bg").trim() || "#0a1827";
      applyBg();
      scene.fog = new THREE.Fog(bg, 45, 95);
    };
    applyTheme();

    const mql = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (mql) {
      mql.addEventListener("change", applyTheme);
    }

    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });

    scene.add(new THREE.HemisphereLight(0xd6ecff, 0x16304a, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(8, 14, 10);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x7ab8ff, 0.9);
    rim.position.set(-8, 6, -10);
    scene.add(rim);
    const glow = new THREE.PointLight(0x2ad1b5, 0.9, 22);
    glow.position.set(0, -1.5, 0);
    scene.add(glow);

    const M = (c: number, o?: THREE.MeshStandardMaterialParameters) =>
      new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.1 }, o || {}));
    const hdpe = M(0x1a1f23, { roughness: 0.55 });
    const steel = M(0xc3cad0, { metalness: 0.9, roughness: 0.3 });
    const black = M(0x0d0e10, { roughness: 0.7 });

    const add = (
      p: THREE.Object3D,
      g: THREE.BufferGeometry,
      m: THREE.Material,
      x = 0,
      y = 0,
      z = 0,
    ) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      p.add(o);
      return o;
    };

    /* ===== Unit sensor (1 unit = 100 mm, tinggi 4,2 = 420 mm) ===== */
    const S = new THREE.Group();
    scene.add(S);
    const P = {
      cap: new THREE.Group(),
      rack: new THREE.Group(),
      probes: new THREE.Group(),
      top: new THREE.Group(),
      pil: new THREE.Group(),
      bot: new THREE.Group(),
    };
    Object.values(P).forEach((g) => S.add(g));

    // tutup atas Ø120 x 8
    add(P.cap, new THREE.CylinderGeometry(0.6, 0.6, 0.08, 64), hdpe, 0, 2.06, 0);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      add(
        P.cap,
        new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12),
        steel,
        0.45 * Math.cos(a),
        2.11,
        0.45 * Math.sin(a),
      );
    }

    // mata pengait x2
    [-0.28, 0.28].forEach((z) => {
      add(P.cap, new THREE.TorusGeometry(0.1, 0.022, 12, 28), steel, -0.22, 2.25, z);
      add(P.cap, new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), steel, -0.22, 2.14, z);
    });

    // gland + kabel
    add(P.cap, new THREE.CylinderGeometry(0.2, 0.2, 0.08, 6), black, 0.28, 2.14, 0);
    add(P.cap, new THREE.CylinderGeometry(0.15, 0.17, 0.32, 24), black, 0.28, 2.3, 0);
    const stub = add(P.cap, new THREE.CylinderGeometry(0.045, 0.045, 0.5, 12), black, 0.28, 2.72, 0);

    // rak probe Ø108 x 6
    add(P.rack, new THREE.CylinderGeometry(0.54, 0.54, 0.06, 48), M(0x2b3238), 0, 1.95, 0);

    // lima probe pada radius 30 mm
    const pc = [0x2e86de, 0x2ecc71, 0xf1c40f, 0xe67e22, 0xa05fd1];
    pc.forEach((c, i) => {
      const a = (i * 2 * Math.PI) / 5;
      const x = 0.3 * Math.cos(a);
      const z = 0.3 * Math.sin(a);
      add(
        P.probes,
        new THREE.CylinderGeometry(0.1, 0.1, 3.22, 24),
        M(0x59636b, { metalness: 0.5, roughness: 0.4 }),
        x,
        0.31,
        z,
      );
      add(P.probes, new THREE.CylinderGeometry(0.1, 0.1, 0.4, 24), M(c, { roughness: 0.35 }), x, -1.5, z);
      add(P.probes, new THREE.SphereGeometry(0.1, 16, 10), M(c, { roughness: 0.35 }), x, -1.7, z);
    });

    // selubung atas Ø120/110 (tinggi 230)
    const lp = [
      [0.55, 0],
      [0.6, 0],
      [0.6, 2.3],
      [0.55, 2.3],
    ].map((p) => new THREE.Vector2(p[0], p[1]));
    add(
      P.top,
      new THREE.LatheGeometry(lp, 64),
      new THREE.MeshStandardMaterial({
        color: 0x1a1f23,
        roughness: 0.55,
        metalness: 0.1,
        side: THREE.DoubleSide,
      }),
      0,
      -0.28,
      0,
    );
    add(P.top, new THREE.CylinderGeometry(0.612, 0.612, 0.05, 64), M(0x252b30), 0, -0.28, 0);

    // enam slot 14 x 170 -> enam tiang
    const sa = 0.14 / 0.6;
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3 + sa / 2;
      const a1 = ((i + 1) * Math.PI) / 3 - sa / 2;
      const s = new THREE.Shape();
      s.absarc(0, 0, 0.6, a0, a1, false);
      s.absarc(0, 0, 0.55, a1, a0, true);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: false, curveSegments: 8 });
      g.rotateX(-Math.PI / 2);
      g.translate(0, -1.98, 0);
      add(P.pil, g, hdpe);
    }

    // pelindung bawah Ø120 x 12
    add(P.bot, new THREE.CylinderGeometry(0.6, 0.6, 0.12, 64), hdpe, 0, -2.04, 0);

    /* ===== Kolam + logger (hanya mode Kolam) ===== */
    const pond = new THREE.Group();
    scene.add(pond);
    const R = 8;
    add(
      pond,
      new THREE.CylinderGeometry(R, R, 5.5, 72, 1, true),
      M(0x1d7f8f, { transparent: true, opacity: 0.26, side: THREE.DoubleSide, roughness: 0.2 }),
      0,
      -2.45,
      0,
    );
    add(
      pond,
      new THREE.CylinderGeometry(R - 0.06, R - 0.06, 5.2, 72),
      M(0x2ec4b6, { transparent: true, opacity: 0.2, roughness: 0.1 }),
      0,
      -2.6,
      0,
    );
    const surf = add(
      pond,
      new THREE.CircleGeometry(R - 0.06, 72),
      M(0x8be8dc, { transparent: true, opacity: 0.3, roughness: 0.1 }),
      0,
      0,
      0,
    );
    surf.rotation.x = -Math.PI / 2;
    const bed = add(pond, new THREE.CircleGeometry(R, 72), M(0x0c2438, { roughness: 0.9 }), 0, -5.2, 0);
    bed.rotation.x = -Math.PI / 2;
    const t1 = add(
      pond,
      new THREE.TorusGeometry(R, 0.14, 12, 96),
      M(0x62cdf2, { emissive: 0x1a6f94, emissiveIntensity: 0.6 }),
      0,
      0.3,
      0,
    );
    t1.rotation.x = Math.PI / 2;
    const t2 = add(
      pond,
      new THREE.TorusGeometry(R + 0.1, 0.1, 12, 96),
      M(0x1f5fae, { emissive: 0x0e3a7a, emissiveIntensity: 0.5 }),
      0,
      -5.1,
      0,
    );
    t2.rotation.x = Math.PI / 2;

    // tanah + rumput (grup 'grid' ikut tampil/hilang bersama kolam)
    const grid = new THREE.Group();
    grid.position.y = -5.35;
    scene.add(grid);
    const gU = { value: 0 };
    const disposableTextures: THREE.Texture[] = [];

    {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const x = c.getContext("2d");
      if (x) {
        x.fillStyle = "#6b5237";
        x.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 1400; i++) {
          x.fillStyle =
            Math.random() < 0.5
              ? `rgba(40,28,18,${0.15 + Math.random() * 0.25})`
              : `rgba(150,120,85,${0.1 + Math.random() * 0.2})`;
          const s = 1 + Math.random() * 2.5;
          x.fillRect(Math.random() * 128, Math.random() * 128, s, s);
        }
      }
      const tx = new THREE.CanvasTexture(c);
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      tx.repeat.set(45, 45);
      disposableTextures.push(tx);
      const g = add(
        grid,
        new THREE.RingGeometry(R - 0.08, 70, 96),
        new THREE.MeshStandardMaterial({ map: tx, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
        0,
        0.1,
        0,
      );
      g.rotation.x = -Math.PI / 2;
    }

    {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const x = c.getContext("2d");
      if (x) {
        const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, "rgba(70,120,45,.75)");
        gr.addColorStop(1, "rgba(70,120,45,0)");
        x.fillStyle = gr;
        x.fillRect(0, 0, 64, 64);
      }
      const tx = new THREE.CanvasTexture(c);
      disposableTextures.push(tx);
      for (let i = 0; i < 34; i++) {
        const pr = 3 + Math.random() * 5;
        const rc = R + 1 + pr + Math.random() * 26;
        const an = Math.random() * 6.28;
        const m = add(
          grid,
          new THREE.CircleGeometry(pr, 24),
          M(0xffffff, {
            map: tx,
            transparent: true,
            depthWrite: false,
            roughness: 1,
            opacity: 0.6 + Math.random() * 0.4,
          }),
          rc * Math.cos(an),
          0.11 + i * 0.0004,
          rc * Math.sin(an),
        );
        m.rotation.x = -Math.PI / 2;
      }
    }

    {
      const N = 1500;
      const bg2 = new THREE.ConeGeometry(0.045, 1, 3);
      bg2.translate(0, 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide });
      mat.onBeforeCompile = (s) => {
        s.uniforms.uT = gU;
        s.vertexShader =
          "uniform float uT;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;transformed.x+=sin(uT*1.6+ph)*.1*position.y;transformed.z+=cos(uT*1.3+ph)*.07*position.y;",
          );
      };
      const im = new THREE.InstancedMesh(bg2, mat, N);
      const d = new THREE.Object3D();
      const col = new THREE.Color();
      const px = (R + 1.4) * Math.cos(-0.5);
      const pz = (R + 1.4) * Math.sin(-0.5);
      let n = 0;
      while (n < N) {
        const an = Math.random() * 6.28;
        const rc = R + 0.7 + Math.pow(Math.random(), 1.7) * 32;
        const cx = rc * Math.cos(an);
        const cz = rc * Math.sin(an);
        if (
          Math.hypot(cx - 10.8, cz + 0.8) < 2.4 ||
          Math.hypot(cx + 10.8, cz + 0.65) < 2.4 ||
          Math.hypot(cx - px, cz - pz) < 3.2
        ) {
          continue;
        }
        for (let k = 0; k < 6 && n < N; k++, n++) {
          d.position.set(cx + (Math.random() - 0.5) * 0.6, 0.1, cz + (Math.random() - 0.5) * 0.6);
          d.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6.28, (Math.random() - 0.5) * 0.4);
          d.scale.set(1, 0.35 + Math.random() * 0.6, 1);
          d.updateMatrix();
          im.setMatrixAt(n, d.matrix);
          im.setColorAt(n, col.setHSL(0.2 + Math.random() * 0.1, 0.5 + Math.random() * 0.2, 0.25 + Math.random() * 0.13));
        }
      }
      im.frustumCulled = false;
      grid.add(im);
    }

    // riak air
    const rip = [0, 1].map(() => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1, 64),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.02;
      pond.add(m);
      return m;
    });

    // ikan & udang
    const FM = (c: number, o?: THREE.MeshStandardMaterialParameters) =>
      M(c, Object.assign({ roughness: 0.45 }, o || {}));

    function fin(pts: number[][], mat: THREE.Material) {
      const s = new THREE.Shape();
      s.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
      g.translate(0, 0, -0.015);
      return new THREE.Mesh(g, mat);
    }

    let nilaSkin: THREE.CanvasTexture | null = null;
    function nilaTex() {
      const W = 1024;
      const H = 512;
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const x = c.getContext("2d")!;
      const h = document.createElement("canvas");
      h.width = W;
      h.height = H / 2;
      const y = h.getContext("2d")!;

      const gr = y.createLinearGradient(0, 0, 0, H / 2);
      (
        [
          [0, "#e9dfd3"],
          [0.18, "#cfd5d0"],
          [0.45, "#a3b1ad"],
          [0.7, "#7f8d80"],
          [1, "#4b584d"],
        ] as [number, string][]
      ).forEach((s) => gr.addColorStop(s[0], s[1]));
      y.fillStyle = gr;
      y.fillRect(0, 0, W, H / 2);
      y.fillStyle = "rgba(235,205,195,.2)";
      y.fillRect(W * 0.08, 40, W * 0.19, 170);

      for (let i = 0; i < 9; i++) {
        const bx = W * (0.32 + i * 0.07);
        const bg = y.createLinearGradient(bx - 14, 0, bx + 14, 0);
        bg.addColorStop(0, "rgba(35,45,40,0)");
        bg.addColorStop(0.5, "rgba(35,45,40,.28)");
        bg.addColorStop(1, "rgba(35,45,40,0)");
        y.fillStyle = bg;
        y.fillRect(bx - 14, 40, 28, 216);
      }

      for (let r = 0; r < 22; r++) {
        for (let k = 0; k < 70; k++) {
          const sx = W * 0.27 + k * 10.5 + (r % 2) * 5.2;
          const sy = 8 + r * 11;
          if (sx > W) continue;
          y.lineWidth = 1;
          y.strokeStyle = "rgba(30,40,35,.16)";
          y.beginPath();
          y.arc(sx, sy, 6.5, -1.2, 1.2);
          y.stroke();
          y.strokeStyle = "rgba(255,255,255,.12)";
          y.beginPath();
          y.arc(sx - 1.5, sy, 6.5, -1.2, 1.2);
          y.stroke();
        }
      }

      y.fillStyle = "rgba(40,50,45,.45)";
      for (let k = 0; k < 60; k++) {
        const u = 0.3 + k * 0.011;
        y.fillRect(u * W, u < 0.62 ? 160 : 128, 3, 2);
      }
      y.strokeStyle = "rgba(30,40,35,.5)";
      y.lineWidth = 2;
      y.beginPath();
      y.moveTo(0.27 * W, 215);
      y.quadraticCurveTo(0.3 * W, 130, 0.22 * W, 40);
      y.stroke();
      y.fillStyle = "rgba(20,28,25,.65)";
      y.beginPath();
      y.arc(0.255 * W, 192, 9, 0, 6.3);
      y.fill();

      x.drawImage(h, 0, 0);
      x.save();
      x.translate(0, H);
      x.scale(1, -1);
      x.drawImage(h, 0, 0);
      x.restore();

      const t = new THREE.CanvasTexture(c);
      t.flipY = false;
      t.anisotropy = 4;
      disposableTextures.push(t);
      return t;
    }

    function finTex(rc: string, mc: string, ec: string, sp: number, bars?: boolean) {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 64;
      const x = c.getContext("2d")!;
      const gr = x.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, mc);
      gr.addColorStop(0.7, mc);
      gr.addColorStop(1, ec);
      x.fillStyle = gr;
      x.fillRect(0, 0, 256, 64);
      for (let i = 0; i <= 40; i++) {
        x.strokeStyle = rc;
        x.lineWidth = i < sp ? 2.4 : 1;
        x.globalAlpha = i < sp ? 0.85 : 0.5;
        x.beginPath();
        x.moveTo(i * 6.4, 0);
        x.lineTo(i * 6.4, 64);
        x.stroke();
      }
      x.globalAlpha = 0.4;
      x.fillStyle = "rgb(40,45,40)";
      if (bars) [14, 28, 42].forEach((v) => x.fillRect(0, v, 256, 5));
      const t = new THREE.CanvasTexture(c);
      t.flipY = false;
      disposableTextures.push(t);
      return t;
    }

    function gfin(
      fn: (a: number, b: number) => [number, number, number],
      na: number,
      nb: number,
      mat: THREE.Material,
    ) {
      const Pos: number[] = [];
      const U: number[] = [];
      const I: number[] = [];
      for (let b = 0; b <= nb; b++) {
        for (let a = 0; a <= na; a++) {
          Pos.push(...fn(a / na, b / nb));
          U.push(a / na, b / nb);
        }
      }
      for (let b = 0; b < nb; b++) {
        for (let a = 0; a < na; a++) {
          const i = b * (na + 1) + a;
          I.push(i, i + 1, i + na + 1, i + 1, i + na + 2, i + na + 1);
        }
      }
      const ge = new THREE.BufferGeometry();
      ge.setAttribute("position", new THREE.Float32BufferAttribute(Pos, 3));
      ge.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
      ge.setIndex(I);
      ge.computeVertexNormals();
      const m = new THREE.Mesh(ge, mat);
      m.userData.b = Float32Array.from(Pos);
      m.renderOrder = -1;
      m.frustumCulled = false;
      return m;
    }

    function tilapia() {
      const g = new THREE.Group();
      const defo: THREE.Mesh[] = [];
      if (!nilaSkin) nilaSkin = nilaTex();

      const us: number[] = [];
      for (let i = 0; i <= 48; i++) us.push(i / 48);
      us.push(1.012);
      const Pos: number[] = [];
      const U: number[] = [];
      const I: number[] = [];
      const NT = 28;
      us.forEach((u) => {
        const k = u > 1 ? 0.05 : 1;
        for (let j = 0; j <= NT; j++) {
          const p = bpt(u, -Math.PI / 2 + (j / NT) * 2 * Math.PI);
          Pos.push(p[0], p[1] * k, p[2] * k);
          U.push(Math.min(u, 1), j / NT);
        }
      });
      for (let i = 0; i < us.length - 1; i++) {
        for (let j = 0; j < NT; j++) {
          const a = i * (NT + 1) + j;
          const b = a + NT + 1;
          I.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
      const bgGeo = new THREE.BufferGeometry();
      bgGeo.setAttribute("position", new THREE.Float32BufferAttribute(Pos, 3));
      bgGeo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
      bgGeo.setIndex(I);
      bgGeo.computeVertexNormals();

      const body = new THREE.Mesh(
        bgGeo,
        new THREE.MeshPhysicalMaterial({
          map: nilaSkin,
          roughness: 0.38,
          metalness: 0.2,
          clearcoat: 0.6,
          clearcoatRoughness: 0.3,
        }),
      );
      body.userData.b = Float32Array.from(Pos);
      body.frustumCulled = false;
      g.add(body);
      defo.push(body);

      const fm = (t: THREE.Texture, c?: number) =>
        new THREE.MeshStandardMaterial({
          map: t,
          color: c || 0xffffff,
          transparent: true,
          side: THREE.DoubleSide,
          roughness: 0.6,
          depthWrite: false,
        });
      const tD = finTex("rgba(60,66,55,1)", "rgba(120,135,120,.6)", "rgba(200,95,85,.3)", 22);
      const tC = finTex("rgba(70,60,55,1)", "rgba(150,140,125,.6)", "rgba(205,100,90,.3)", 8, true);
      const tP = finTex("rgba(110,115,105,1)", "rgba(190,200,190,.4)", "rgba(230,225,215,.15)", 3);

      const dor = gfin(
        (a, b) => {
          const u = 0.21 + 0.67 * a;
          const h = (0.1 + 0.2 * a) * Math.sqrt(Math.min(1, a * 10, (1 - a) * 6));
          return [1 - 2 * u - b * h * 0.25, prof(u)[0] - 0.03 + b * h, 0];
        },
        40,
        4,
        fm(tD),
      );
      const anl = gfin(
        (a, b) => {
          const u = 0.56 + 0.26 * a;
          const h = 0.17 * Math.pow(Math.sin(Math.PI * Math.pow(a, 0.8)), 0.6);
          return [1 - 2 * u - b * h * 0.3, -prof(u)[1] + 0.03 - b * h, 0];
        },
        24,
        4,
        fm(tD),
      );
      const cau = gfin(
        (a, b) => {
          const f = a * 2 - 1;
          return [-1 - b * (0.42 + 0.12 * (1 - f * f)), 0.1 * f + b * 0.27 * f, 0];
        },
        24,
        6,
        fm(tC),
      );
      [dor, anl, cau].forEach((m) => {
        g.add(m);
        defo.push(m);
      });

      const pcs: { o: THREE.Group; s: number }[] = [];
      [-1, 1].forEach((s) => {
        const pc = new THREE.Group();
        const p = bpt(0.31, -0.25);
        pc.position.set(p[0], p[1], p[2] * s * 0.98);
        pc.add(
          gfin(
            (a, b) => {
              const L = 0.16 + 0.3 * Math.sin(Math.PI * (0.12 + 0.7 * a));
              return [-b * L * 0.9, 0.07 - 0.14 * a - b * L * (0.1 + 0.5 * a), 0];
            },
            14,
            4,
            fm(tP),
          ),
        );
        g.add(pc);
        pcs.push({ o: pc, s });

        const pv = new THREE.Group();
        const q = bpt(0.33, -1.35);
        pv.position.set(q[0], q[1], q[2] * s);
        pv.rotation.y = s * 0.5;
        pv.add(
          gfin(
            (a, b) => {
              const L = 0.12 + 0.2 * Math.sin(Math.PI * (0.2 + 0.6 * a));
              return [0.04 - 0.08 * a - b * L * 0.9, -b * L * 0.55, 0];
            },
            10,
            4,
            fm(tP, 0xf2e6e0),
          ),
        );
        g.add(pv);

        const e = bpt(0.105, 0.58);
        const ir = new THREE.Mesh(
          new THREE.SphereGeometry(0.052, 16, 12),
          new THREE.MeshPhysicalMaterial({ color: 0xc9a45a, roughness: 0.2, clearcoat: 1 }),
        );
        ir.position.set(e[0], e[1], e[2] * s);
        g.add(ir);
        const pu = new THREE.Mesh(
          new THREE.SphereGeometry(0.032, 12, 10),
          new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1 }),
        );
        pu.position.set(e[0] + 0.012, e[1] + 0.004, e[2] * s + s * 0.034);
        g.add(pu);
      });

      const mo = add(g, new THREE.SphereGeometry(1, 10, 8), M(0xb87a70, { roughness: 0.5 }), 1, -0.005, 0);
      mo.scale.set(0.03, 0.022, 0.04);
      g.userData.tail = new THREE.Group();
      g.userData.swim = (ph: number) => {
        defo.forEach((m) => {
          const at = m.geometry.attributes.position as THREE.BufferAttribute;
          const B = m.userData.b as Float32Array;
          const A = at.array as Float32Array;
          for (let i = 0; i < A.length; i += 3) {
            const p = (1 - B[i]) / 2.55;
            A[i + 2] = B[i + 2] + 0.15 * (0.03 + 0.9 * p * p) * Math.sin(5.65 * p - ph);
          }
          at.needsUpdate = true;
          if (m === body) {
            const g2 = m.geometry;
            g2.computeVertexNormals();
            const N = g2.attributes.normal.array as Float32Array;
            for (let i = 0; i < us.length; i++) {
              const a = i * (NT + 1) * 3;
              const b = (i * (NT + 1) + NT) * 3;
              for (let k = 0; k < 3; k++) {
                const v = (N[a + k] + N[b + k]) / 2;
                N[a + k] = N[b + k] = v;
              }
            }
          }
        });
        pcs.forEach((q) => {
          q.o.rotation.y = q.s * (0.45 + 0.14 * Math.sin(ph * 0.5));
        });
      };
      (g.userData.swim as (ph: number) => void)(0);
      return g;
    }

    let skinTex: THREE.CanvasTexture | null = null;
    function shrimp(idx: number) {
      const g = new THREE.Group();
      const B = new THREE.Group();
      B.position.x = 0.3;
      g.add(B);

      if (!skinTex) {
        const tc = document.createElement("canvas");
        tc.width = 128;
        tc.height = 64;
        const x = tc.getContext("2d")!;
        x.fillStyle = "#ddd5c3";
        x.fillRect(0, 0, 128, 64);
        for (let i = 0; i < 5; i++) {
          x.fillStyle = "rgba(120,95,70,.14)";
          x.fillRect(0, i * 13 + 3, 128, 4);
        }
        for (let i = 0; i < 280; i++) {
          x.fillStyle = `rgba(${(60 + Math.random() * 40) | 0},45,30,${0.12 + Math.random() * 0.25})`;
          x.beginPath();
          x.arc(Math.random() * 128, Math.random() * 64, 0.6 + Math.random() * 1.6, 0, 6.3);
          x.fill();
        }
        skinTex = new THREE.CanvasTexture(tc);
        disposableTextures.push(skinTex);
      }

      const bm = new THREE.MeshPhysicalMaterial({
        map: skinTex,
        color: [0xffffff, 0xe9f0ea, 0xf3e8dc][idx % 3],
        roughness: 0.38,
        metalness: 0,
        clearcoat: 0.7,
        clearcoatRoughness: 0.35,
      });
      const dk = M(0x6b4a34, { roughness: 0.5 });
      const lgm = M(0xe8c9b4, { roughness: 0.5 });
      const pink = M(0xd9856b, { roughness: 0.5 });
      const red = M(0xc8553f, { roughness: 0.5, side: THREE.DoubleSide });
      const blu = M(0x5a6fb8, { roughness: 0.45, side: THREE.DoubleSide });
      const antm = M(0xb4573a, { roughness: 0.5 });
      const eyem = M(0x14100c, { roughness: 0.15, metalness: 0.2 });

      // Karapas
      add(B, new THREE.SphereGeometry(1, 28, 20), bm, 0.5, 0.1, 0).scale.set(0.52, 0.4, 0.34);
      add(B, new THREE.SphereGeometry(1, 20, 14), bm, 0.92, 0, 0).scale.set(0.3, 0.22, 0.22);
      [-1, 1].forEach((s) =>
        add(B, new THREE.SphereGeometry(1, 16, 12), bm, 0.4, -0.02, s * 0.2).scale.set(0.3, 0.25, 0.14),
      );
      add(B, new THREE.SphereGeometry(1, 12, 8), M(0xa8927a, { roughness: 0.6 }), 0.55, 0.49, 0).scale.set(
        0.35,
        0.035,
        0.045,
      );

      // Rostrum bergigi
      {
        const L = 0.8;
        const yc = (t: number) => 0.02 + 0.14 * t * t;
        const hw = (t: number) => 0.065 * (1 - t) + 0.01;
        const rs = new THREE.Shape();
        const top = (xx: number) => {
          const t = Math.min(1, xx / L);
          return yc(t) + hw(t);
        };
        rs.moveTo(0, yc(0) - hw(0));
        for (let k = 1; k <= 10; k++) {
          const t = k / 10;
          rs.lineTo(t * L, yc(t) - hw(t));
          if (k === 5 || k === 7) {
            rs.lineTo(t * L + 0.015, yc(t) - hw(t) - 0.035);
            rs.lineTo(t * L + 0.03, yc(t) - hw(t));
          }
        }
        rs.lineTo(L, yc(1) + hw(1));
        for (let i = 7; i >= 0; i--) {
          const tx = ((0.08 + i * 0.075) * L) / 0.8;
          const xr = tx + 0.03;
          const xa = tx + 0.012;
          const xl = tx - 0.005;
          rs.lineTo(xr, top(xr));
          rs.lineTo(xa, top(xa) + 0.04);
          rs.lineTo(xl, top(xl));
        }
        rs.lineTo(0, yc(0) + hw(0));
        rs.closePath();
        const rg = new THREE.ExtrudeGeometry(rs, { depth: 0.035, bevelEnabled: false });
        rg.translate(0, 0, -0.0175);
        const rm = new THREE.Mesh(rg, bm);
        rm.position.set(0.98, 0.2, 0);
        B.add(rm);
      }

      // Mata bertangkai
      [-1, 1].forEach((s) => {
        const st = add(B, new THREE.CylinderGeometry(0.028, 0.032, 0.14, 8), bm, 1.02, 0.05, s * 0.14);
        st.rotation.x = Math.PI / 2;
        add(B, new THREE.SphereGeometry(0.06, 14, 10), eyem, 1.04, 0.06, s * 0.23).scale.set(1, 1, 1.1);
      });

      // Antenula pendek + sisik antena
      [-1, 1].forEach((s) => {
        [
          [
            [1.04, 0.1, s * 0.06],
            [1.4, 0.2, s * 0.12],
            [1.8, 0.15, s * 0.3],
          ],
          [
            [1.04, 0.1, s * 0.07],
            [1.3, 0.12, s * 0.2],
            [1.55, 0.04, s * 0.4],
          ],
        ].forEach((p) =>
          add(
            B,
            new THREE.TubeGeometry(
              new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(q[0], q[1], q[2]))),
              16,
              0.01,
              5,
            ),
            antm,
          ),
        );
        add(B, new THREE.SphereGeometry(1, 12, 8), pink, 1.12, -0.03, s * 0.2).scale.set(0.25, 0.02, 0.09);
      });

      // Antena panjang
      const AG = [-1, 1].map((s) => {
        const a = new THREE.Group();
        a.position.set(1.0, 0, s * 0.13);
        B.add(a);
        add(
          a,
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(
              [
                [0, 0, 0],
                [0.5, 0.1, s * 0.25],
                [0.3, 0.15, s * 0.8],
                [-0.8, 0.1, s * 1.4],
                [-2.2, 0, s * 1.8],
              ].map((q) => new THREE.Vector3(q[0], q[1], q[2])),
            ),
            48,
            0.011,
            5,
          ),
          antm,
        );
        return { g: a, s };
      });

      // Kaki 5 pasang
      const legs: { pv: THREE.Group; kn: THREE.Group; s: number; k: number; base: number }[] = [];
      [0.86, 0.7, 0.54, 0.38, 0.24].forEach((lx, k) =>
        [-1, 1].forEach((s) => {
          const L1 = k < 3 ? 0.2 : 0.26;
          const L2 = k < 3 ? 0.24 : 0.28;
          const pv = new THREE.Group();
          pv.position.set(lx, -0.08, s * 0.15);
          B.add(pv);
          add(pv, new THREE.CylinderGeometry(0.022, 0.018, L1, 8), lgm, 0, -L1 / 2, 0);
          const kn = new THREE.Group();
          kn.position.y = -L1;
          pv.add(kn);
          add(kn, new THREE.CylinderGeometry(0.018, 0.012, L2, 8), lgm, 0, -L2 / 2, 0);
          add(kn, new THREE.SphereGeometry(0.03, 8, 6), k < 3 ? pink : lgm, 0, -L2, 0).scale.set(
            0.8,
            k < 3 ? 1.6 : 1,
            0.8,
          );
          const base = k < 3 ? 0.5 : -0.4;
          pv.rotation.set(-s * 0.7, 0, base);
          kn.rotation.x = s * 0.7;
          legs.push({ pv, kn, s, k, base });
        }),
      );

      // Abdomen 6 ruas
      let px = 0.05;
      let py = 0.15;
      let ph = 0;
      const hs = [0.27, 0.29, 0.3, 0.28, 0.24, 0.18];
      const ws = [0.8, 0.85, 0.85, 0.8, 0.72, 0.6];
      const pleo: { pv: THREE.Group; s: number; k: number }[] = [];
      const l = 0.36;
      for (let k = 0; k < 6; k++) {
        ph = -0.25 + k * 0.15;
        const dx = -Math.cos(ph);
        const dy = -Math.sin(ph);
        const sg = new THREE.Group();
        sg.position.set(px + (dx * l) / 2, py + (dy * l) / 2, 0);
        sg.rotation.z = Math.atan2(dy, dx);
        B.add(sg);
        add(sg, new THREE.SphereGeometry(1, 24, 16), bm).scale.set(l * 0.66, hs[k], hs[k] * ws[k]);
        [-1, 1].forEach((s) =>
          add(sg, new THREE.SphereGeometry(1, 12, 8), bm, 0, hs[k] * 0.55, s * hs[k] * ws[k] * 0.6).scale.set(
            l * 0.5,
            hs[k] * 0.5,
            hs[k] * 0.18,
          ),
        );
        add(sg, new THREE.SphereGeometry(1, 10, 6), dk, 0.02, -hs[k] * 0.97, 0).scale.set(l * 0.35, 0.025, 0.035);
        if (k < 5) {
          [-1, 1].forEach((s) => {
            const pv = new THREE.Group();
            pv.position.set(0.04, hs[k] * 0.8, s * hs[k] * ws[k] * 0.5);
            sg.add(pv);
            add(pv, new THREE.SphereGeometry(1, 10, 8), pink, 0, 0.1, 0).scale.set(0.035, 0.11, 0.06);
            pleo.push({ pv, s, k });
          });
        }
        px += dx * l;
        py += dy * l;
      }

      // Kipas ekor
      const TF = new THREE.Group();
      TF.position.set(px, py, 0);
      TF.rotation.z = Math.atan2(-Math.sin(ph), -Math.cos(ph));
      B.add(TF);
      const FN = new THREE.Group();
      TF.add(FN);
      const tel = fin(
        [
          [-0.05, 0],
          [0.1, 0.07],
          [0.35, 0.045],
          [0.55, 0],
          [0.35, -0.045],
          [0.1, -0.07],
        ],
        bm,
      );
      tel.rotation.x = Math.PI / 2;
      FN.add(tel);
      [-1, 1].forEach((s) => {
        const up = [
          [-0.02, 0.04],
          [0.15, 0.12],
          [0.35, 0.22],
          [0.52, 0.24],
          [0.62, 0.17],
          [0.6, 0.06],
          [0.5, 0],
          [0.15, 0],
        ].map((p) => [p[0], p[1] * s]);
        [
          [1, 0],
          [0.8, 0.3],
        ].forEach((q) => {
          const o = fin(
            up.map((p) => [p[0] * q[0], p[1] * q[0]]),
            red,
          );
          o.rotation.set(Math.PI / 2, s * q[1], 0);
          FN.add(o);
          const inn = fin(
            up.map((p) => [p[0] * q[0] * 0.85 + 0.03, p[1] * q[0] * 0.78]),
            blu,
          );
          inn.position.y = 0.012;
          inn.rotation.set(Math.PI / 2, s * q[1], 0);
          FN.add(inn);
        });
      });

      g.userData.anim = (t: number) => {
        legs.forEach((L) => {
          const w = Math.sin(t * 3.2 + L.k * 1.1 + (L.s > 0 ? 0 : Math.PI));
          L.pv.rotation.z = L.base + w * (L.k < 3 ? 0.12 : 0.24);
          L.kn.rotation.x = L.s * (0.65 + Math.max(0, w) * 0.3);
        });
        pleo.forEach((p) => {
          p.pv.rotation.x = p.s * (0.35 + Math.sin(t * 9 - p.k * 0.8) * 0.3);
        });
        AG.forEach((a) => {
          a.g.rotation.y = Math.sin(t * 1.3 + a.s) * 0.07;
        });
        FN.rotation.z = Math.sin(t * 2.1) * 0.08;
      };
      return g;
    }

    const fauna: FaunaItem[] = [];
    for (let i = 0; i < 3; i++) {
      const f = tilapia();
      f.scale.setScalar(1.05);
      pond.add(f);
      fauna.push({ o: f, t: "f", i });
    }
    for (let i = 0; i < 3; i++) {
      const f = shrimp(i);
      f.scale.setScalar(0.62);
      pond.add(f);
      fauna.push({ o: f, t: "s", i });
    }

    let feed = 0;
    function animFauna(t: number) {
      fauna.forEach((q) => {
        const i = q.i;
        const o = q.o;
        if (q.t === "f") {
          const a = t * (0.32 + i * 0.06) + i * 2.1;
          const r = 4.3 + i * 1;
          o.position.set(
            r * Math.cos(a),
            (-2.2 - i * 0.7 + Math.sin(t * 0.8 + i) * 0.15) * (1 - feed) +
              (-0.55 - i * 0.1 + Math.sin(t * 5 + i) * 0.05) * feed,
            r * Math.sin(a),
          );
          o.rotation.y = -a - Math.PI / 2;
          (o.userData.swim as (ph: number) => void)(t * 6 + i);
        } else {
          const a = -t * (0.12 + i * 0.03) + i * 2.1;
          const r = 2.2 + i * 1.4;
          const h = Math.max(0, Math.sin(t * 1.5 + i * 2)) * 0.35;
          o.position.set(r * Math.cos(a), -4.88 + h, r * Math.sin(a));
          o.rotation.y = Math.PI / 2 - a;
          o.rotation.z = h * 0.6;
          if (o.userData.anim) (o.userData.anim as (t: number) => void)(t + i * 1.7);
        }
      });
    }

    // gelembung
    const NB = 50;
    const bp = new Float32Array(NB * 3);
    const bs: number[] = [];
    for (let i = 0; i < NB; i++) {
      const a = Math.random() * 6.28;
      const r = Math.sqrt(Math.random()) * 7;
      bp[i * 3] = r * Math.cos(a);
      bp[i * 3 + 1] = -Math.random() * 5;
      bp[i * 3 + 2] = r * Math.sin(a);
      bs.push(0.3 + Math.random() * 0.6);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.BufferAttribute(bp, 3));
    pond.add(new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0.6 })));

    // kabel layanan
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          [
            [0.28, 1.12, 0],
            [0.28, 1.8, 0],
            [1.3, 2.6, 0.3],
            [3.6, 2.3, 0.7],
            [6, 1.4, 0.9],
            [8.2, 0.9, 0.9],
            [9.8, 0.2, 0.8],
            [10.8, 0.05, 0.35],
            [10.8, 0.6, 0],
          ].map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        ),
        140,
        0.05,
        8,
      ),
      black,
    );
    pond.add(cable);

    // Logger IP66 pada tiang
    const LG = new THREE.Group();
    LG.position.set(10.8, 1.85, 0);
    pond.add(LG);
    add(LG, new THREE.BoxGeometry(3, 2.3, 1.1), M(0xe3e7ea, { roughness: 0.4 }));
    add(LG, new THREE.BoxGeometry(3.6, 2.6, 0.1), M(0xb9c0c6, { metalness: 0.5, roughness: 0.4 }), 0, 0, -0.6);
    add(LG, new THREE.BoxGeometry(2.8, 2.1, 0.14), M(0xbfe6f5, { transparent: true, opacity: 0.1, roughness: 0.1 }), 0, 0, 0.62);

    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 320;
    const tex = new THREE.CanvasTexture(cvs);
    disposableTextures.push(tex);
    let lastD = -9;
    function drawLcd(t: number) {
      const x = cvs.getContext("2d");
      if (!x) return;
      x.fillStyle = "#04141b";
      x.fillRect(0, 0, 512, 320);
      x.fillStyle = "#3fe0c0";
      x.font = "bold 22px monospace";
      x.fillText("EBII GREEN", 14, 28);
      x.fillStyle = "#6aa9b8";
      x.font = "16px monospace";
      x.fillText("ILUSTRASI", 398, 28);
      const D = [
        ["DO", (5.8 + Math.sin(t * 0.5) * 0.2).toFixed(1), "mg/L"],
        ["Temperature", (29.4 + Math.sin(t * 0.3) * 0.3).toFixed(1), "\u00b0C"],
        ["pH", (7.8 + Math.sin(t * 0.4) * 0.05).toFixed(2), ""],
        ["Power", (0.84 + Math.sin(t * 0.9) * 0.03).toFixed(2), "kW"],
        ["Ammonia", (0.05 + Math.sin(t * 0.7) * 0.005).toFixed(3), "mg/L"],
        ["Power Factor", (0.92 + Math.sin(t * 0.4) * 0.01).toFixed(2), ""],
      ];
      D.forEach((d, n) => {
        const cx = 12 + (n % 2) * 252;
        const cy = 40 + Math.floor(n / 2) * 92;
        x.fillStyle = "#08262f";
        x.fillRect(cx, cy, 236, 84);
        x.strokeStyle = "#14525e";
        x.lineWidth = 2;
        x.strokeRect(cx, cy, 236, 84);
        x.fillStyle = "#6aa9b8";
        x.font = "17px monospace";
        x.fillText(d[0], cx + 10, cy + 24);
        x.fillStyle = "#9fe8dc";
        x.font = "bold 38px monospace";
        x.fillText(d[1], cx + 10, cy + 68);
        x.fillStyle = "#6aa9b8";
        x.font = "16px monospace";
        x.fillText(d[2], cx + 236 - 10 - x.measureText(d[2]).width, cy + 68);
      });
      tex.needsUpdate = true;
    }
    drawLcd(0);
    add(LG, new THREE.PlaneGeometry(2.56, 1.6), new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0.58);
    add(LG, new THREE.CylinderGeometry(0.14, 0.14, 0.3, 16), steel, 0, -1.3, 0);
    add(pond, new THREE.CylinderGeometry(0.12, 0.12, 8.2, 16), M(0x7c868e, { metalness: 0.7 }), 10.8, -1.1, -0.8);
    add(pond, new THREE.BoxGeometry(2.6, 0.15, 2), M(0x4a5560), 10.8, -5.2, -0.8);

    // antena + sinyal
    add(LG, new THREE.CylinderGeometry(0.1, 0.1, 0.25, 16), black, -1.1, 1.25, 0);
    add(LG, new THREE.CylinderGeometry(0.06, 0.07, 1.5, 16), black, -1.1, 2.0, 0);
    const arcs = [0.45, 0.75, 1.05].map((r) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.04, 32, 1, -0.7, 1.4),
        new THREE.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, side: THREE.DoubleSide }),
      );
      m.position.set(-1.1, 2.75, 0);
      LG.add(m);
      return m;
    });

    // Panel meter energi
    const PNX = -10.8;
    const PNZ = 0;
    const PNY = 1.3;
    add(pond, new THREE.CylinderGeometry(0.12, 0.12, 6.5, 16), M(0x7c868e, { metalness: 0.7 }), PNX, -1.95, PNZ - 0.65);
    add(pond, new THREE.BoxGeometry(2.6, 0.15, 2), M(0x4a5560), PNX, -5.2, PNZ - 0.65);
    const PN = new THREE.Group();
    PN.position.set(PNX, PNY, PNZ);
    pond.add(PN);
    add(PN, new THREE.BoxGeometry(2.3, 2.9, 0.1), M(0xb9c0c6, { metalness: 0.5, roughness: 0.4 }), 0, 0, -0.45);
    add(PN, new THREE.BoxGeometry(1.9, 2.5, 0.8), M(0xf2f4f6, { roughness: 0.4 }));
    add(PN, new THREE.BoxGeometry(1.95, 0.12, 0.84), M(0xd5dade, { roughness: 0.4 }), 0, 1.2, 0);
    add(PN, new THREE.BoxGeometry(1.62, 0.95, 0.06), black, 0, 0.5, 0.41);

    const cv2 = document.createElement("canvas");
    cv2.width = 256;
    cv2.height = 128;
    const tex2 = new THREE.CanvasTexture(cv2);
    disposableTextures.push(tex2);
    let lastE = -9;
    let kwh = 1284.36;
    function drawPanel(t: number) {
      const x = cv2.getContext("2d");
      if (!x) return;
      x.fillStyle = "#03120f";
      x.fillRect(0, 0, 256, 128);
      const v = (220 + Math.sin(t * 0.6) * 1.8).toFixed(1);
      const a = (3.8 + Math.sin(t * 0.9) * 0.15).toFixed(2);
      const kw = (0.84 + Math.sin(t * 0.9) * 0.03).toFixed(2);
      const pf = (0.92 + Math.sin(t * 0.4) * 0.01).toFixed(2);
      const hz = (50 + Math.sin(t * 0.3) * 0.05).toFixed(2);
      x.fillStyle = "#5dff9d";
      x.font = "bold 34px monospace";
      x.fillText(kwh.toFixed(2), 10, 40);
      x.font = "bold 18px monospace";
      x.fillText("kWh", 196, 40);
      x.fillStyle = "#9fe8dc";
      x.font = "bold 17px monospace";
      x.fillText(v + " V", 10, 72);
      x.fillText(a + " A", 138, 72);
      x.fillText(kw + " kW", 10, 98);
      x.fillText("PF " + pf, 138, 98);
      x.fillStyle = "#6aa9b8";
      x.font = "13px monospace";
      x.fillText(hz + " Hz", 10, 120);
      x.fillText("AERATOR", 160, 120);
      tex2.needsUpdate = true;
    }
    drawPanel(0);
    add(PN, new THREE.PlaneGeometry(1.55, 0.78), new THREE.MeshBasicMaterial({ map: tex2 }), 0, 0.5, 0.445);
    add(PN, new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff4b4b }), -0.45, -0.2, 0.42);
    const ledG = add(
      PN,
      new THREE.SphereGeometry(0.07, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x2ee06d }),
      0.45,
      -0.2,
      0.42,
    );

    [-0.45, -0.15, 0.15, 0.45].forEach((x) => {
      add(PN, new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), M(0x59636b), x, -0.6, 0.42).rotation.x = Math.PI / 2;
    });
    add(PN, new THREE.BoxGeometry(1.1, 0.22, 0.02), M(0x1b6f9c), 0, -0.95, 0.41);
    [-0.5, 0, 0.5].forEach((x) => add(PN, new THREE.CylinderGeometry(0.09, 0.09, 0.18, 12), black, x, -1.5, 0.1));

    const dp: number[][] = [
      [PNX + 0.5, PNY - 1.55, PNZ + 0.1],
      [PNX + 0.9, 0.1, PNZ + 0.5],
      [-8.1, 0.5, 0.3],
    ];
    for (let k = 1; k < 12; k++) {
      const th = Math.PI - (k * Math.PI) / 12;
      dp.push([R * Math.cos(th), 0.5, R * Math.sin(th)]);
    }
    dp.push([9.3, 0.45, 0.3], [10.5, 0.2, 0.35], [10.8, 0.3, 0.12], [10.8, 0.42, 0]);
    pond.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(dp.map((p) => new THREE.Vector3(p[0], p[1], p[2]))),
          200,
          0.04,
          8,
        ),
        M(0x2ecc71, { roughness: 0.5 }),
      ),
    );

    /* ===== Petambak + dermaga: memberi pakan ===== */
    const PG = new THREE.Group();
    pond.add(PG);
    PG.position.set(R * Math.cos(-0.5), 0, R * Math.sin(-0.5));
    PG.rotation.y = Math.atan2(-PG.position.x, -PG.position.z);
    const wood = M(0x9a6b3f, { roughness: 0.85 });
    const wood2 = M(0x7a5230, { roughness: 0.9 });
    for (let i = 0; i < 8; i++) {
      add(PG, new THREE.BoxGeometry(3, 0.12, 0.48), i % 2 ? wood : wood2, 0, 0.19, -2.35 + i * 0.55);
    }
    [-1.2, 1.2].forEach((x) => add(PG, new THREE.BoxGeometry(0.14, 0.14, 4.5), wood2, x, 0.06, -0.4));
    [-1.3, 1.3].forEach((x) =>
      [-2.2, 1.4].forEach((z) => add(PG, new THREE.CylinderGeometry(0.1, 0.1, 5.4, 10), wood2, x, -2.6, z)),
    );
    [-0.5, 0.5].forEach((x) => add(PG, new THREE.BoxGeometry(0.08, 5.4, 0.08), wood2, x, -2.55, -2.6));
    for (let k = 0; k < 12; k++) add(PG, new THREE.BoxGeometry(1, 0.06, 0.06), wood, 0, -5.0 + k * 0.43, -2.6);

    const FA = new THREE.Group();
    FA.position.set(0, 0.25, -1);
    PG.add(FA);
    const skin = M(0xc58b60, { roughness: 0.6 });
    const shirt = M(0xe3862a, { roughness: 0.7 });
    const pants = M(0x2b3f66, { roughness: 0.8 });
    const boot = M(0x15181a, { roughness: 0.6 });
    const straw = M(0xd9b866, { roughness: 0.8, side: THREE.DoubleSide });
    [-0.2, 0.2].forEach((x) => {
      add(FA, new THREE.CylinderGeometry(0.17, 0.19, 0.7, 14), boot, x, 0.35, 0);
      add(FA, new THREE.CylinderGeometry(0.16, 0.15, 0.9, 14), pants, x, 1.1, 0);
      add(FA, new THREE.BoxGeometry(0.3, 0.14, 0.55), boot, x, 0.07, 0.12);
    });
    const UB = new THREE.Group();
    UB.position.set(0, 1.55, 0);
    FA.add(UB);
    add(UB, new THREE.CylinderGeometry(0.42, 0.38, 1.2, 18), shirt, 0, 0.6, 0).scale.z = 0.7;
    add(UB, new THREE.CylinderGeometry(0.12, 0.12, 0.2, 10), skin, 0, 1.28, 0);
    add(UB, new THREE.SphereGeometry(0.3, 18, 14), skin, 0, 1.58, 0);
    add(UB, new THREE.ConeGeometry(0.82, 0.38, 28, 1, true), straw, 0, 1.95, 0);
    [-1, 1].forEach((s) => add(UB, new THREE.SphereGeometry(0.035, 8, 6), black, 0.11 * s, 1.6, 0.27));

    const AL = 0.65;
    const BL = 0.6;
    function limb() {
      const u = new THREE.Group();
      const f = new THREE.Group();
      add(u, new THREE.CylinderGeometry(0.11, 0.1, AL, 12), shirt, 0, -AL / 2, 0);
      add(u, new THREE.SphereGeometry(0.11, 10, 8), shirt);
      add(f, new THREE.CylinderGeometry(0.095, 0.08, BL, 12), skin, 0, -BL / 2, 0);
      const h = add(f, new THREE.SphereGeometry(0.12, 12, 10), skin, 0, -BL, 0);
      UB.add(u, f);
      return { u, f, h };
    }
    const aR = limb();
    const aL = limb();
    const SR = new THREE.Vector3(0.5, 1.1, 0);
    const SL = new THREE.Vector3(-0.5, 1.1, 0);
    const DN = new THREE.Vector3(0, -1, 0);

    function reach(a: ReturnType<typeof limb>, Spos: THREE.Vector3, T: THREE.Vector3, side: number) {
      const d0 = T.clone().sub(Spos);
      const d = Math.min(Math.max(d0.length(), 0.1), AL + BL - 0.02);
      const u = d0.normalize();
      const x = (AL * AL - BL * BL + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, AL * AL - x * x));
      const pole = new THREE.Vector3(side * 0.6, -1, -0.2);
      pole.addScaledVector(u, -pole.dot(u)).normalize();
      const E = Spos.clone().addScaledVector(u, x).addScaledVector(pole, h);
      a.u.position.copy(Spos);
      a.u.quaternion.setFromUnitVectors(DN, E.clone().sub(Spos).normalize());
      a.f.position.copy(E);
      a.f.quaternion.setFromUnitVectors(DN, Spos.clone().addScaledVector(u, d).sub(E).normalize());
    }

    const bk = new THREE.Group();
    bk.position.set(-0.05, 0.25, 0.68);
    UB.add(bk);
    const bm = M(0x2f7fd0, { side: THREE.DoubleSide, roughness: 0.5 });
    add(bk, new THREE.CylinderGeometry(0.36, 0.28, 0.55, 20, 1, true), bm);
    add(bk, new THREE.CylinderGeometry(0.28, 0.28, 0.03, 20), bm, 0, -0.27, 0);
    add(bk, new THREE.CylinderGeometry(0.34, 0.34, 0.03, 20), M(0x8a5a2b, { roughness: 0.9 }), 0, 0.2, 0);

    const pm = M(0x8a5a2b, { roughness: 0.9 });
    const pgm = new THREE.SphereGeometry(0.07, 8, 6);
    const grab = add(aR.h, new THREE.SphereGeometry(0.1, 8, 6), pm, 0, -0.07, 0.08);
    grab.visible = false;
    const PL: { m: THREE.Mesh; v: THREE.Vector3; s: number; tm: number }[] = [];
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(pgm, pm);
      m.visible = false;
      pond.add(m);
      PL.push({ m, v: new THREE.Vector3(), s: 0, tm: 0 });
    }
    const RP: { m: THREE.Mesh; a: number }[] = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1, 32),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      pond.add(m);
      RP.push({ m, a: 9 });
    }

    let turb = 0;
    const tc = document.createElement("canvas");
    tc.width = tc.height = 64;
    {
      const x = tc.getContext("2d");
      if (x) {
        const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, "rgba(150,120,70,1)");
        g.addColorStop(1, "rgba(150,120,70,0)");
        x.fillStyle = g;
        x.fillRect(0, 0, 64, 64);
      }
    }
    const tTex = new THREE.CanvasTexture(tc);
    disposableTextures.push(tTex);
    PG.updateMatrixWorld(true);
    const tc0 = PG.localToWorld(new THREE.Vector3(0, 0, 3.8));
    const TB = [
      [-0.08, 2.6, 0.07],
      [-1.2, 2.9, 0.05],
      [-2.4, 3.2, 0.045],
      [-3.6, 3.4, 0.045],
      [-5.12, 3.6, 0.1],
    ].map((d) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(d[1] * 2, d[1] * 2),
        new THREE.MeshBasicMaterial({ map: tTex, transparent: true, opacity: 0, depthWrite: false }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      pond.add(m);
      return { m, y: d[0], a: d[2] };
    });

    let rpi = 0;
    const hw = new THREE.Vector3();
    const tt = new THREE.Vector3();
    const tg = new THREE.Vector3();
    const tg2 = new THREE.Vector3();
    const TL = new THREE.Vector3(-0.36, 0.42, 0.66);

    function splash(p: THREE.Vector3) {
      const r = RP[rpi++ % RP.length];
      r.a = 0;
      r.m.position.set(p.x, 0.03, p.z);
    }

    function toss() {
      aR.h.getWorldPosition(hw);
      let n = 0;
      for (const p of PL) {
        if (p.s || n >= 14) continue;
        n++;
        const tf = 0.8 + Math.random() * 0.25;
        tt.set((Math.random() - 0.5) * 2.4, 0.02, 3.2 + Math.random() * 1.8);
        PG.localToWorld(tt);
        p.m.position.copy(hw);
        p.m.visible = true;
        p.s = 1;
        p.tm = 0;
        p.v.set((tt.x - hw.x) / tf, (tt.y - hw.y + 6 * tf * tf) / tf, (tt.z - hw.z) / tf);
      }
    }

    const K0 = [0.55, 0.55, 0.45];
    const K1 = [0.02, 0.55, 0.68];
    const K2 = [0.6, 0.3, -0.25];
    const K3 = [0.35, 1, 1.1];
    const K4 = [0.15, 0.85, 1.15];
    const KF: [number, number[], number][] = [
      [0, K0, 0.03],
      [0.6, K1, 0.12],
      [1, K1, 0.12],
      [1.5, K2, -0.06],
      [1.85, K3, 0.2],
      [2.15, K4, 0.18],
      [3, K0, 0.03],
      [4.2, K0, 0.03],
    ];
    const CY = 4.2;
    let ph0 = 0;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function animFarmer(t: number, dt: number) {
      const ph = reduce ? 0 : t % CY;
      let k = 0;
      while (k < KF.length - 2 && ph >= KF[k + 1][0]) k++;
      const a = KF[k];
      const b = KF[k + 1];
      let u = Math.min(1, Math.max(0, (ph - a[0]) / (b[0] - a[0])));
      u = u * u * (3 - 2 * u);
      tg.fromArray(a[1]).lerp(tg2.fromArray(b[1]), u);
      UB.rotation.x = a[2] + (b[2] - a[2]) * u;
      reach(aR, SR, tg, 1);
      reach(aL, SL, TL, -1);
      grab.visible = ph > 1 && ph < 1.85;
      if (!reduce && ph0 < 1.85 && ph >= 1.85) toss();
      ph0 = ph;
      let fl = 0;
      for (const p of PL) {
        if (!p.s) continue;
        const y = p.m.position;
        if (p.s === 1) {
          p.v.y -= 12 * dt;
          y.addScaledVector(p.v, dt);
          if (y.y <= 0.03 && p.v.y < 0) {
            y.y = 0.03;
            p.s = 2;
            p.tm = 0;
            splash(y);
            turb = Math.min(1, turb + 0.012);
          }
        } else if (p.s === 2) {
          p.tm += dt;
          y.y = 0.03 + Math.sin(p.tm * 5 + y.x * 3) * 0.012;
          fl = 1;
          if (p.tm > 2.4) p.s = 3;
        } else {
          y.y -= dt * 0.9;
          if (y.y < -1.5) {
            p.s = 0;
            p.m.visible = false;
          }
        }
      }
      feed += (fl - feed) * Math.min(1, dt * 2.5);
      turb *= 1 - Math.min(1, 0.05 * dt);
      TB.forEach((o, i) => {
        o.m.visible = turb > 0.01;
        (o.m.material as THREE.MeshBasicMaterial).opacity = o.a * turb;
        o.m.position.set(tc0.x + Math.sin(t * 0.15 + i) * 0.3, o.y, tc0.z + Math.cos(t * 0.12 + i) * 0.3);
      });
      for (const r of RP) {
        if (r.a < 1.4) {
          r.a += dt;
          const s = r.a / 1.4;
          r.m.visible = s < 1;
          r.m.scale.setScalar(0.15 + s * 1.1);
          (r.m.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - s);
        } else {
          r.m.visible = false;
        }
      }
    }

    /* ===== Label ===== */
    lbls.innerHTML = "";
    const L: LabelItem[] = [];
    function anc(parent: THREE.Object3D, pos: [number, number, number], text: string, m: ViewMode) {
      const o = new THREE.Object3D();
      o.position.set(...pos);
      parent.add(o);
      const e = document.createElement("div");
      e.className = styles.lb;
      e.textContent = text;
      lbls!.appendChild(e);
      L.push({ o, e, mode: m });
    }
    anc(P.cap, [0.6, 2.06, 0], "Tutup Atas", "d");
    anc(P.cap, [-0.22, 2.37, 0.28], "Mata Pengait", "d");
    anc(P.cap, [0.28, 2.9, 0], "Gland Kabel", "d");
    anc(P.rack, [0.54, 1.95, 0], "Rak Probe", "d");
    anc(P.probes, [0.3, 0, 0], "Probe", "d");
    anc(P.top, [0.6, 0.87, 0], "Selubung", "d");
    anc(P.pil, [0.6, -1.1, 0], "Slot Air", "d");
    anc(P.bot, [0.6, -2.04, 0], "Pelindung Bawah", "d");
    anc(S, [0.6, 1.9, 0], "Unit Sensor", "p");
    anc(pond, [6, 1.4, 0.9], "Kabel Layanan", "p");
    anc(LG, [0, 0, 0.7], "Layar Lokal", "p");
    anc(LG, [-1.1, 2.2, 0], "Antena", "p");
    anc(LG, [1.5, 1.0, 0], "Logger IP66", "p");
    anc(PN, [-0.95, 1.45, 0.4], "Panel Meter Energi", "p");
    anc(PN, [0, 0.5, 0.5], "Layar kWh", "p");
    anc(PN, [0.95, -0.2, 0.4], "Indikator Status", "p");

    /* ===== Mode & Animasi ===== */
    let currentMode: ViewMode = "p";
    let ex = 0;
    let exG = 0;
    let animT = 0;

    const G = {
      p: { c: new THREE.Vector3(6, 9, 28), t: new THREE.Vector3(0, -0.8, 0), sy: -1.6 },
      d: { c: new THREE.Vector3(6, 2.5, 9), t: new THREE.Vector3(0, 0.2, 0), sy: 0 },
      x: { c: new THREE.Vector3(10, 0, 17), t: new THREE.Vector3(0, -1.6, 0), sy: 0 },
      cur: { c: new THREE.Vector3(6, 9, 28), t: new THREE.Vector3(0, -0.8, 0), sy: -1.6 },
    };

    const applyMode = (m: ViewMode, e: boolean) => {
      currentMode = m;
      exG = e ? 1 : 0;
      pond.visible = grid.visible = m === "p";
      controls.maxPolarAngle = m === "p" ? Math.PI * 0.44 : Math.PI * 0.6;
      stub.visible = m !== "p";
      bgOn = m !== "p";
      applyBg();
      const k = m === "p" ? "p" : exG ? "x" : "d";
      G.cur = G[k];
      animT = 2.2;
    };

    setSceneModeRef.current = applyMode;
    camera.position.copy(G.p.c);
    controls.target.copy(G.p.t);
    applyMode("p", false);

    const resize = () => {
      width = root.clientWidth || 640;
      height = root.clientHeight || 430;
      if (bgOn) applyBg();
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      if (width < height) {
        G.p.c.set(8, 12, 38);
      } else {
        G.p.c.set(6, 9, 28);
      }
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(root);
    resize();

    const v = new THREE.Vector3();
    const clock = new THREE.Clock();
    let rafId = 0;

    const frame = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      if (animT > 0) {
        animT -= dt;
        const g = G.cur;
        camera.position.lerp(g.c, 0.07);
        controls.target.lerp(g.t, 0.07);
      }
      ex += (exG - ex) * 0.08;
      (Object.keys(OFFSETS) as Array<keyof typeof OFFSETS>).forEach((k) => {
        P[k].position.y = ex * OFFSETS[k];
      });
      const sy = G.cur.sy;
      S.position.y += (sy + (currentMode === "p" && !reduce ? Math.sin(t * 1.2) * 0.03 : 0) - S.position.y) * 0.1;

      if (currentMode === "p") {
        glow.intensity = 0.9;
        gU.value = reduce ? 0 : t;
        animFarmer(t, dt);
        animFauna(t);
        if (t - lastD > 1) {
          lastD = t;
          drawLcd(t);
        }
        if (t - lastE > 1) {
          lastE = t;
          kwh += 0.01;
          drawPanel(t);
        }
        ledG.scale.setScalar(0.85 + 0.3 * Math.abs(Math.sin(t * 2)));
        const p = bg.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < NB; i++) {
          let y = p.array[i * 3 + 1] + bs[i] * dt;
          if (y > 0) y = -5;
          (p.array as Float32Array)[i * 3 + 1] = y;
        }
        p.needsUpdate = true;
        rip.forEach((m, i) => {
          const s = (t * 0.35 + i * 0.5) % 1;
          m.scale.setScalar(0.6 + s * 3.2);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - s);
        });
        arcs.forEach((m, i) => {
          (m.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.6 * Math.max(0, Math.sin(t * 3 - i * 0.9));
        });
      }

      controls.update();
      renderer.render(scene, camera);

      const want: ViewMode = currentMode === "p" ? "p" : "d";
      const show = showLabelsRef.current;
      L.forEach((l) => {
        const on = show && l.mode === want;
        if (!on) {
          l.e.style.display = "none";
          return;
        }
        l.o.getWorldPosition(v);
        v.project(camera);
        if (v.z > 1) {
          l.e.style.display = "none";
          return;
        }
        l.e.style.display = "block";
        l.e.style.transform = `translate(${Math.round((v.x * 0.5 + 0.5) * width + 6)}px,${Math.round(
          (-v.y * 0.5 + 0.5) * height - 10,
        )}px)`;
      });

      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      if (mql) mql.removeEventListener("change", applyTheme);
      controls.dispose();
      controlsRef.current = null;
      setSceneModeRef.current = null;
      if (bgT) bgT.dispose();
      disposableTextures.forEach((t) => t.dispose());
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((mat) => mat.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      lbls.innerHTML = "";
    };
  }, []);

  const handlePond = () => {
    setMode("p");
    setExploded(false);
    setSceneModeRef.current?.("p", false);
  };

  const handleDetail = () => {
    setMode("d");
    setExploded(false);
    setSceneModeRef.current?.("d", false);
  };

  const handleExplode = () => {
    const nextExploded = !(mode === "d" && exploded);
    setMode("d");
    setExploded(nextExploded);
    setSceneModeRef.current?.("d", nextExploded);
  };

  return (
    <div ref={rootRef} className={styles.root}>
      <canvas ref={canvasRef} className={styles.canvas} />
      <div ref={labelsRef} className={styles.lbls} />
      <div className={styles.header}>
        <h3 className={styles.title}>EBII Green System</h3>
        <p className={styles.subtitle}>
          Unit sensor kualitas air portabel – seret untuk memutar, cubit atau gulir untuk zoom
        </p>
      </div>
      <nav className={styles.nav} aria-label="Kontrol ilustrasi 3D">
        <button
          type="button"
          className={styles.btn}
          aria-pressed={mode === "p"}
          onClick={handlePond}
        >
          Kolam
        </button>
        <button
          type="button"
          className={styles.btn}
          aria-pressed={mode === "d" && !exploded}
          onClick={handleDetail}
        >
          Detail alat
        </button>
        <button
          type="button"
          className={styles.btn}
          aria-pressed={mode === "d" && exploded}
          onClick={handleExplode}
        >
          Bongkar komponen
        </button>
        <button
          type="button"
          className={styles.btn}
          aria-pressed={showLabels}
          onClick={() => setShowLabels((prev) => !prev)}
        >
          Label
        </button>
        <button
          type="button"
          className={styles.btn}
          aria-pressed={autoRotate}
          onClick={() => setAutoRotate((prev) => !prev)}
        >
          Putar otomatis
        </button>
      </nav>
    </div>
  );
}
