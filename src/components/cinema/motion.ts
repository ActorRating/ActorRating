import type { homeSpotlights } from "@/lib/home-featured-performance";
// A faceted metal star projected from a solid mesh with a raised central ridge.
export function renderStar(
  el: HTMLCanvasElement,
  yaw: number,
  pitch: number,
  roll: number,
  light: number,
) {
  const c = el.getContext("2d"),
    w = el.width;
  if (!c) return;
  type Point = [number, number, number];
  c.clearRect(0, 0, w, w);
  const pts: Point[][] = [],
    faces: { q: Point[]; t: number; b: number; z: number }[] = [];
  function point(x: number, y: number, z: number): Point {
    const X = x * Math.cos(yaw) + z * Math.sin(yaw);
    let Z = z * Math.cos(yaw) - x * Math.sin(yaw);
    const Y = y * Math.cos(pitch) - Z * Math.sin(pitch);
    Z = Z * Math.cos(pitch) + y * Math.sin(pitch);
    const s = (w * 0.478) / (1 - Z * 0.18);
    return [
      w * 0.5 + s * (X * Math.cos(roll) - Y * Math.sin(roll)),
      w * 0.525 + s * (Y * Math.cos(roll) + X * Math.sin(roll)),
      Z,
    ];
  }
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.49 : 1,
      x = r * Math.sin(a),
      y = -r * Math.cos(a);
    pts.push([
      point(x, y, -0.095),
      point(x, y, 0.055),
      point(0.965 * x, 0.965 * y, 0.1),
      point(0.918 * x, 0.918 * y, i % 2 ? 0.19 : 0.136),
    ]);
  }
  const center = point(0, 0, 0.39);
  function face(q: Point[], t: number, b: number) {
    const z = q.reduce((v, p) => v + p[2], 0) / q.length;
    faces.push({ q, t, b, z });
  }
  for (let i = 0; i < 10; i++) {
    const a = pts[i],
      b = pts[(i + 1) % 10],
      angle = (Math.PI * i) / 5;
    const lum =
      0.53 +
      0.31 * Math.cos(angle + 1.2 + yaw * 2) +
      0.21 * Math.sin(3 * angle + 0.7 + light);
    const glint = Math.pow(Math.max(0, Math.cos(angle + light * 1.3)), 12);
    face([a[0], b[0], b[1], a[1]], lum * 0.45, 0.2);
    face([a[1], b[1], b[2], a[2]], 0.65 + lum * 0.5, lum * 0.65);
    face([a[2], b[2], b[3], a[3]], lum * 0.75 + 0.2, 0.95);
    face(
      [a[3], b[3], center],
      lum + 0.22 * glint,
      (i % 2 ? 0.42 : 0.85) + 0.11 * Math.cos(light + angle),
    );
  }
  function gold(v: number) {
    v = Math.min(1, Math.max(0, v));
    return `rgb(${Math.min(255, 128 + v * 310)},${36 + v * 215},${6 + v * 18 + 197 * v ** 4})`;
  }
  for (const { q, t, b } of faces.sort((a, b) => a.z - b.z)) {
    const grad = c.createLinearGradient(
      q[0][0],
      q[0][1],
      q[q.length - 1][0],
      q[q.length - 1][1],
    );
    grad.addColorStop(0, gold(t));
    grad.addColorStop(0.55, gold(0.44 * t + 0.56 * b));
    grad.addColorStop(1, gold(b));
    c.fillStyle = c.strokeStyle = grad;
    c.lineJoin = "round";
    c.lineWidth = 1.1;
    c.beginPath();
    q.forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    c.stroke();
    c.fill();
  }
}

export function animateSpotlight(
  hero: HTMLElement,
  slide: (typeof homeSpotlights)[number],
) {
  const air = hero.querySelector<HTMLCanvasElement>("#air")!;
  const ctx = air.getContext("2d")!;
  if (!ctx) return () => {};
  const heroStar = hero.querySelector<HTMLCanvasElement>(".sculpt")!;
  const layer = hero.querySelector("#scene")!.lastElementChild!;
  const smoke = layer.querySelector<HTMLElement>(".smoke");
  const lead = layer.querySelector<HTMLElement>(".lead");
  const backdrop = layer.querySelector<HTMLElement>(".backdrop");
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  let W = 0,
    H = 0,
    phase = 0,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    sc = 0,
    frame = 0,
    last = 0,
    visible = true;
  let seed = 288;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const flecks = Array.from({ length: 300 }, () => ({
    x: rand(),
    y: rand(),
    z: rand() ** 3,
    u: rand(),
    p: rand() * 6.28,
  }));
  // Draw each ember's halo once. Only the small resulting bitmaps move.
  const sparks = Array.from({ length: slide === "atom" ? 9 : 0 }, (_, i) => {
    const bmp = document.createElement("canvas");
    bmp.width = bmp.height = 44;
    const c = bmp.getContext("2d")!;
    c.translate(22, 22);
    if (i > 2) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 22);
      g.addColorStop(0, i > 5 ? "#ff6925b8" : "#ff692583");
      g.addColorStop(1, "#f0320000");
      c.fillStyle = g;
      c.fillRect(-22, -22, 44, 44);
    }
    c.fillStyle = "#ffb34a";
    c.beginPath();
    c.ellipse(0, 0, 3.3, 5 + (i % 3) * 4, 0.5 + (i % 3) * 0.45, 0, Math.PI * 2);
    c.fill();
    return bmp;
  });
  // One canvas shared by the five atmospheres. Coordinates wrap offscreen.
  function environment(t: number) {
    const mobile = W <= 720;
    const center = mobile ? 0.5 : 0.73;
    const faceY = mobile ? 0.27 : 0.39;
    const count =
      slide === "ledger"
        ? 175
        : slide === "paul"
          ? 255
          : slide === "vito"
            ? 74
            : 55;
    ctx.save();
    if (slide === "vito") {
      // Amber shafts through the office blinds, with slow drifting dust.
      const beam = ctx.createLinearGradient(W * 0.42, 0, W * 0.68, H * 0.8);
      beam.addColorStop(0, "#ffd69d21");
      beam.addColorStop(1, "#d68c2800");
      ctx.fillStyle = beam;
      const offset =
        W * (mobile ? 0.13 : 0.43) + Math.sin(0.29 * t) * 8 + x * 14;
      for (let i = 0; i < 4; i++) {
        const base = offset + i * W * 0.038;
        ctx.beginPath();
        ctx.moveTo(base, 0);
        ctx.lineTo(base + W * 0.014, 0);
        ctx.lineTo(base - W * 0.21, H);
        ctx.lineTo(base - W * 0.27, H);
        ctx.fill();
      }
    }
    if (slide === "ledger") {
      // Reflections of passing street lights over the rain.
      const glow = ctx.createLinearGradient(0, 0, W, 0);
      glow.addColorStop(0, "#6676c7");
      glow.addColorStop(0.6, "#246cd400");
      glow.addColorStop(1, "#b3183b");
      ctx.globalAlpha = 0.07 + 0.06 * Math.sin(t * 1.4);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    }
    for (let i = 0; i < (mobile ? count * 0.62 : count); i++) {
      const f = flecks[i];
      const z = 0.23 + f.z;
      const wobble = Math.sin(f.p + t * (0.48 + f.z * 0.4));
      let u = f.x,
        v = f.y;
      if (slide === "barbie") {
        v = (f.y + 1 - ((t * 0.035 * z) % 1)) % 1;
        u += 0.02 * wobble;
      }
      if (slide === "ledger") {
        v = (f.y + t * (0.27 + z * 0.42)) % 1;
        u = (f.x + v * 0.092) % 1;
      }
      if (slide === "paul") {
        u = (f.x + t * (0.045 + z * 0.21)) % 1;
        v += wobble * 0.046 - Math.sin(u * 6 + t * 0.4) * 0.05;
      }
      if (slide === "vito") {
        v = (f.y + 1 - ((t * 0.019 * z) % 1)) % 1;
        u += 0.036 * wobble;
      }
      const px = u * W - x * 42 * z,
        py = v * H - y * 29 * z;
      const edge = Math.min(
        1,
        Math.max(
          0,
          (Math.hypot((u - center) * (mobile ? 1.1 : 2), v - faceY) - 0.16) * 7,
        ),
      );
      const alpha =
        edge *
        Math.min(1, v * 9, (1 - v) * 7) *
        (mobile
          ? Math.min(1, Math.max(0, (0.62 - v) * 5))
          : Math.min(1, u * 1.5));
      if (alpha < 0.02) continue;
      ctx.globalAlpha = alpha * (0.21 + z * 0.35);
      if (slide === "ledger") {
        ctx.strokeStyle = "#c3deff";
        ctx.globalAlpha *= 0.58;
        ctx.lineWidth = 0.4 + z * 0.55;
        const len = 7 + z * 21;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + len * 0.18, py + len);
        ctx.stroke();
      } else if (slide === "barbie") {
        // Four-point, candy-coloured camera glints.
        const pulse = Math.max(0, wobble) ** 4;
        if (pulse < 0.04) continue;
        ctx.globalAlpha = alpha * pulse;
        const l = (3 + z * 8) * pulse;
        ctx.fillStyle = f.u > 0.5 ? "#fff8fd" : "#ffabed";
        ctx.beginPath();
        ctx.moveTo(px - l, py);
        ctx.quadraticCurveTo(px, py, px, py - l * 1.48);
        ctx.quadraticCurveTo(px, py, px + l, py);
        ctx.quadraticCurveTo(px, py, px, py + l * 1.48);
        ctx.quadraticCurveTo(px, py, px - l, py);
        ctx.fill();
      } else if (slide === "paul") {
        ctx.fillStyle = f.u > 0.35 ? "#ffda88" : "#be7835";
        ctx.fillRect(px, py, z * 4.2, z * 1.35);
      } else {
        ctx.fillStyle = "#ffeac1";
        ctx.beginPath();
        ctx.arc(px, py, 0.55 + z * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  function particles(t: number) {
    ctx.clearRect(0, 0, W, H);
    if (slide !== "atom") {
      environment(t);
      return;
    }
    const small = W <= 720,
      base = Math.min(1.25, W / 875),
      count = small ? 165 : flecks.length;
    for (let i = 0; i < count; i++) {
      const f = flecks[i],
        a = f.p + t * (0.4 + f.z),
        v = (f.y + 1 - ((t * (0.013 + f.z * 0.042)) % 1)) % 1;
      const px =
          ((f.x + 0.009 * t + 1) % 1) * W + Math.sin(a) * 13 - x * 35 * f.z,
        py = v * H - y * 28 * f.z;
      const edge = Math.min(
        1,
        Math.max(
          0,
          (Math.abs(px / W - (small ? 0.5 : 0.72)) - (small ? 0.19 : 0.09)) *
            15,
        ) + (v - 0.71 > 0 ? (v - 0.71) * 12 : 0),
      );
      const opacity =
        (0.36 + 0.25 * Math.sin(a) + f.z * 0.34) *
        Math.min(v * 6, (1 - v) * 7, 1) *
        edge *
        (px < W * 0.43 ? 0.32 : 1);
      if (opacity < 0.03) continue;
      const size = (0.35 + f.z * 1.55) * base * 6;
      ctx.globalAlpha = opacity;
      ctx.drawImage(
        sparks[(f.z > 0.7 ? 6 : f.z > 0.35 ? 3 : 0) + (i % 3)],
        px - size,
        py - size,
        size * 2,
        size * 2,
      );
    }
  }

  function move(el: HTMLElement | null, a: number, b: number, k: number) {
    if (el)
      el.style.transform = `translate3d(${a.toFixed(2)}px,${b.toFixed(2)}px,0) scale(${k.toFixed(5)})`;
  }

  function tick(now: number) {
    frame = 0;
    if (!visible || document.hidden || !W || !H) return;
    const off = media.matches;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    phase = off ? 0 : phase + dt;
    const ease = 1 - Math.exp(-dt * 8);
    x = off ? 0 : x + (tx - x) * ease;
    y = off ? 0 : y + (ty - y) * ease;
    sc = off ? 0 : sc + (Math.max(0, scrollY) - sc) * (1 - Math.exp(-dt * 24));

    const drift = Math.sin(phase * 0.29);
    move(smoke, x * 26 + drift * 9, y * 15 + sc * 0.18, 1.02 + 0.017 * drift);
    move(lead, -x * 16, -y * 8 + sc * 0.065, 1);
    move(backdrop, -x * 14, -y * 9 + sc * 0.07, 1.024);
    particles(phase);
    renderStar(
      heroStar,
      -0.23 + x * 0.52 + 0.21 * Math.sin(phase),
      -0.14 + y * 0.4,
      -0.11 + 0.06 * Math.sin(phase),
      phase * 0.75,
    );

    if (!off) frame = requestAnimationFrame(tick);
  }
  function restart() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }
  const resize = new ResizeObserver(() => {
    W = air.offsetWidth;
    H = air.offsetHeight;
    const d = Math.min(devicePixelRatio, 1.35, 1700 / W);
    air.width = W * d;
    air.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    restart();
  });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    restart();
  });
  function movePointer(e: PointerEvent) {
    if (e.pointerType === "mouse") {
      tx = e.clientX / innerWidth - 0.5;
      ty = (e.clientY + scrollY) / H - 0.5;
    }
  }
  function leave() {
    tx = ty = 0;
  }
  resize.observe(air);
  observer.observe(hero);
  hero.addEventListener("pointermove", movePointer, { passive: true });
  hero.addEventListener("pointerleave", leave);
  media.addEventListener("change", restart);
  document.addEventListener("visibilitychange", restart);
  return () => {
    resize.disconnect();
    observer.disconnect();
    hero.removeEventListener("pointermove", movePointer);
    hero.removeEventListener("pointerleave", leave);
    media.removeEventListener("change", restart);
    document.removeEventListener("visibilitychange", restart);
    cancelAnimationFrame(frame);
  };
}
