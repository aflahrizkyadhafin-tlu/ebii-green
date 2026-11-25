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

    const applyTheme = () => {
      const bg = getComputedStyle(root).getPropertyValue("--bg").trim() || "#0a1827";
      scene.background = new THREE.Color(bg);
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

    const grid = new THREE.GridHelper(80, 40, 0x2f5a80, 0x2f5a80);
    grid.position.y = -5.25;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.25;
    scene.add(grid);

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

    function tilapia() {
      const g = new THREE.Group();
      const body = FM(0x93a89c, { metalness: 0.25 });
      const belly = FM(0xd9cbbf);
      const fm = new THREE.MeshStandardMaterial({ color: 0x6f8a86, side: THREE.DoubleSide, roughness: 0.6 });
      const rm = new THREE.MeshStandardMaterial({ color: 0xc65a52, side: THREE.DoubleSide, roughness: 0.6 });
      add(g, new THREE.SphereGeometry(0.5, 24, 16), body).scale.set(1.9, 1, 0.48);
      add(g, new THREE.SphereGeometry(0.5, 20, 12), belly, 0.05, -0.2, 0).scale.set(1.7, 0.6, 0.42);
      add(g, new THREE.SphereGeometry(0.35, 16, 12), body, 0.78, -0.02, 0).scale.set(1.2, 0.9, 0.5);
      g.add(
        fin(
          [
            [-0.7, 0.4],
            [-0.45, 0.62],
            [-0.1, 0.7],
            [0.3, 0.66],
            [0.62, 0.42],
          ],
          fm,
        ),
      );
      const af = fin(
        [
          [-0.45, -0.38],
          [-0.2, -0.62],
          [0.15, -0.4],
        ],
        rm,
      );
      g.add(af);
      const pf = fin(
        [
          [0, 0],
          [-0.3, -0.1],
          [-0.22, -0.28],
        ],
        fm,
      );
      pf.position.set(0.45, -0.12, 0.22);
      g.add(pf);
      const tg = new THREE.Group();
      tg.position.x = -0.9;
      tg.add(
        fin(
          [
            [0, 0],
            [-0.52, 0.5],
            [-0.38, 0],
            [-0.52, -0.5],
          ],
          rm,
        ),
      );
      g.add(tg);
      g.userData.tail = tg;
      [-1, 1].forEach((s) => {
        add(g, new THREE.SphereGeometry(0.07, 10, 8), M(0xffffff), 1, 0.1, 0.15 * s);
        add(g, new THREE.SphereGeometry(0.04, 8, 6), M(0x050505), 1.04, 0.1, 0.17 * s);
      });
      return g;
    }

    function shrimp() {
      const g = new THREE.Group();
      const m = FM(0xff9a7a, { roughness: 0.4 });
      const m2 = FM(0xe0684b, { roughness: 0.4 });
      const yy = [0.1, 0.06, -0.02, -0.12, -0.22, -0.3];
      for (let k = 0; k < 6; k++) {
        add(g, new THREE.SphereGeometry(0.2 - k * 0.012, 14, 10), k % 2 ? m2 : m, -0.1 - k * 0.19, yy[k], 0).scale.set(
          1.25,
          1,
          1.05,
        );
      }
      add(g, new THREE.SphereGeometry(0.26, 16, 12), m, 0.14, 0.14, 0).scale.set(1.5, 1, 0.9);
      const ro = add(g, new THREE.ConeGeometry(0.05, 0.4, 8), m2, 0.6, 0.22, 0);
      ro.rotation.z = -Math.PI / 2;
      [-1, 1].forEach((s) => {
        add(g, new THREE.SphereGeometry(0.045, 8, 6), M(0x050505), 0.4, 0.24, 0.14 * s);
        const an = add(g, new THREE.CylinderGeometry(0.01, 0.012, 1.6, 6), m2, 1.15, 0.26, 0.35 * s);
        an.rotation.set(0, 0.35 * s, -Math.PI / 2 + 0.2);
      });
      for (let k = 0; k < 5; k++) {
        const lg = add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6), m2, 0.25 - k * 0.15, -0.08, 0.0);
        lg.rotation.z = 0.35;
        add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6), m2, 0.25 - k * 0.15, -0.08, 0.0).rotation.z = 0.35;
      }
      const tf = new THREE.Group();
      tf.position.set(-1.28, -0.36, 0);
      tf.rotation.set(Math.PI / 2, 0, -0.45);
      [-0.4, 0, 0.4].forEach((a) => {
        const f = fin(
          [
            [0, 0],
            [-0.34, 0.13],
            [-0.34, -0.13],
          ],
          m2,
        );
        f.rotation.z = a;
        tf.add(f);
      });
      g.add(tf);
      return g;
    }

    const fauna: FaunaItem[] = [];
    for (let i = 0; i < 3; i++) {
      const f = tilapia();
      f.scale.setScalar(1.25);
      pond.add(f);
      fauna.push({ o: f, t: "f", i });
    }
    for (let i = 0; i < 3; i++) {
      const f = shrimp();
      f.scale.setScalar(0.9);
      pond.add(f);
      fauna.push({ o: f, t: "s", i });
    }

    function animFauna(t: number) {
      fauna.forEach((q) => {
        const i = q.i;
        const o = q.o;
        if (q.t === "f") {
          const a = t * (0.32 + i * 0.06) + i * 2.1;
          const r = 4.3 + i * 1;
          o.position.set(r * Math.cos(a), -2.2 - i * 0.7 + Math.sin(t * 0.8 + i) * 0.15, r * Math.sin(a));
          o.rotation.y = -a - Math.PI / 2;
          (o.userData.tail as THREE.Group).rotation.y = Math.sin(t * 6 + i) * 0.35;
        } else {
          const a = -t * (0.12 + i * 0.03) + i * 2.1;
          const r = 2.2 + i * 1.4;
          const h = Math.max(0, Math.sin(t * 1.5 + i * 2)) * 0.35;
          o.position.set(r * Math.cos(a), -4.85 + h, r * Math.sin(a));
          o.rotation.y = Math.PI / 2 - a;
          o.rotation.z = h * 0.6;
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

    // Panel meter energi (tiang sendiri, di tepi kolam)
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

    // tombol navigasi
    [-0.45, -0.15, 0.15, 0.45].forEach((x) => {
      add(PN, new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), M(0x59636b), x, -0.6, 0.42).rotation.x = Math.PI / 2;
    });
    // label pelat
    add(PN, new THREE.BoxGeometry(1.1, 0.22, 0.02), M(0x1b6f9c), 0, -0.95, 0.41);
    // gland bawah
    [-0.5, 0, 0.5].forEach((x) => add(PN, new THREE.CylinderGeometry(0.09, 0.09, 0.18, 12), black, x, -1.5, 0.1));

    // kabel data RS485 ke logger (hijau): menyusuri bibir kolam sisi depan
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
      stub.visible = m !== "p";
      const k = m === "p" ? "p" : exG ? "x" : "d";
      G.cur = G[k];
      animT = 2.2;
    };

    setSceneModeRef.current = applyMode;
    camera.position.copy(G.p.c);
    controls.target.copy(G.p.t);
    applyMode("p", false);

    let width = root.clientWidth || 640;
    let height = root.clientHeight || 430;
    const resize = () => {
      width = root.clientWidth || 640;
      height = root.clientHeight || 430;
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
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
      tex.dispose();
      tex2.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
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
          Unit sensor kualitas air portabel <br /> seret untuk memutar, cubit atau <br /> gulir untuk zoom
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
