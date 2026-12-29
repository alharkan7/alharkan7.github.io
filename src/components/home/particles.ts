type Dot = [x: number, y: number, tone: number];

interface DotData {
  galaxy: Dot[];
  map: Dot[];
  /** Number of events in each era of the timeline. */
  periods: number[];
}

const TONES = ["#6f9fcb", "#dba95c", "#d98873", "#8d99aa", "#a08fd0", "#74b08d", "#d08fae", "#5fa3ad"];
const SCENE_MS = 6500;
const LANGUAGES = 718;
const TURN = Math.PI * 2;

/** One arrangement of the same dots per scene, in the order VisualPages.astro lists them. */
function buildScenes({ galaxy, map, periods }: DotData): Dot[][] {
  const count = galaxy.length;
  const each = (dot: (i: number) => Dot) => Array.from({ length: count }, (_, i) => dot(i));

  const events = periods.flatMap((total, era) =>
    Array.from({ length: total }, (_, j) => ({ x: -0.5 + (era + (j + 0.5) / total) / periods.length, era, j })),
  );

  return [
    galaxy.map(([x, y, tone]) => [x / 1600, y / 1600, tone]),
    map.map(([x, y, size]) => [x / 1000, y / 1000, [3, 0, 1, 2][size]]),
    each((i) => {
      const k = i % LANGUAGES;
      const angle = k * 2.39996;
      const radius = 0.3 * Math.sqrt(k / LANGUAGES);
      return [Math.cos(angle) * radius, Math.sin(angle) * radius, Math.floor(((angle % TURN) / TURN) * TONES.length)];
    }),
    each((i) => {
      if (i % 5 < 2) {
        const x = i / count;
        return [x - 0.5, (((i * 7) % 11) - 5) * 0.0016, Math.floor(x * periods.length)];
      }
      const { x, era, j } = events[i % events.length];
      const side = j % 2 ? 1 : -1;
      const height = 0.07 + ((j * 5 + era * 3) % 7) * 0.022;
      const t = ((i * 13) % 97) / 97;
      if (i % 3 === 0) return [x, side * height * t, era];
      const angle = i * 2.4;
      const radius = 0.013 * Math.sqrt(t);
      return [x + Math.cos(angle) * radius, side * height + Math.sin(angle) * radius, era];
    }),
  ];
}

export function startParticles(section: HTMLElement, signal: AbortSignal) {
  const canvas = section.querySelector("canvas");
  const context = canvas?.getContext("2d");
  const play = section.querySelector<HTMLButtonElement>("[data-play]");
  const captions = [...section.querySelectorAll<HTMLElement>("[data-scene]")];
  if (!canvas || !context || !play) return;

  let scenes: Dot[][] | undefined;
  let position: [number, number][] = [];
  let scene = 0;
  let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reduced = !playing;
  /** Set by pause, so that a change in progress stops where it is. */
  let held = false;
  let visible = false;
  let frame = 0;
  let previous = 0;
  let sceneStart = 0;
  let clock = 0;
  let pointer: [number, number] | null = null;

  const show = (next: number) => {
    scene = (next + captions.length) % captions.length;
    sceneStart = performance.now();
    captions.forEach((caption, i) => caption.toggleAttribute("data-active", i === scene));
    canvas.setAttribute("aria-label", captions[scene].querySelector("p")?.textContent ?? "");
  };

  /** Returns whether any dot is still on its way. */
  const draw = (step: number) => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const { clientWidth: width, clientHeight: height } = canvas;
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const scale = Math.min(width * 0.94, height * 1.45) * ratio;
    const size = ratio * (width > 760 ? 1.25 : 0.9);
    const at = pointer && playing ? [(pointer[0] * ratio - w / 2) / scale, (pointer[1] * ratio - h / 2) / scale] : null;
    let moving = false;

    context.clearRect(0, 0, w, h);
    scenes![scene].forEach(([x, y, tone], i) => {
      const dot = position[i];
      if (!held) {
        const ease = reduced && !playing ? 1 : 1 - Math.pow(1 - 0.045 - (i % 17) * 0.0035, step);
        dot[0] += (x - dot[0]) * ease;
        dot[1] += (y - dot[1]) * ease;
        moving ||= Math.abs(x - dot[0]) + Math.abs(y - dot[1]) > 0.0005;
      }
      if (at) {
        const dx = dot[0] - at[0];
        const dy = dot[1] - at[1];
        const near = 0.006 - (dx * dx + dy * dy);
        if (near > 0) {
          const push = (near * 1.6) / Math.sqrt(0.006 - near + 1e-5);
          dot[0] += dx * push;
          dot[1] += dy * push;
        }
      }
      const speed = clock * (0.8 + (i % 7) * 0.09);
      const sway = 0.004 + (i % 4) * 0.0012;
      const left = w / 2 + (dot[0] + Math.sin(speed + i * 1.7) * sway) * scale;
      const top = h / 2 + (dot[1] + Math.cos(speed * 0.9 + i * 2.3) * sway) * scale;
      context.fillStyle = TONES[tone];
      context.beginPath();
      context.arc(left, top, size * (0.7 + (i % 5) * 0.16), 0, TURN);
      context.fill();
    });
    return moving;
  };

  const tick = (now: number) => {
    frame = 0;
    if (!scenes || !visible) return;
    const step = Math.min(30, (now - (previous || now)) / 16.7);
    previous = now;
    if (playing) {
      clock += step * 0.0167;
      if (now - sceneStart > SCENE_MS) show(scene + 1);
    }
    const moving = draw(step);
    // Paused and settled, there is nothing left to draw.
    if (playing || moving) frame = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame) return;
    previous = 0;
    frame = requestAnimationFrame(tick);
  };

  const updatePlay = () => {
    play.classList.toggle("is-paused", !playing);
    play.setAttribute("aria-label", playing ? "Pause the animation" : "Play the animation");
  };

  play.addEventListener("click", () => {
    playing = !playing;
    held = !playing;
    sceneStart = performance.now();
    updatePlay();
    wake();
  }, { signal });

  section.querySelectorAll<HTMLElement>("[data-step]").forEach((button) =>
    button.addEventListener("click", () => {
      held = false;
      show(scene + Number(button.dataset.step));
      wake();
    }, { signal }),
  );

  canvas.addEventListener("pointermove", (event) => { pointer = [event.offsetX, event.offsetY]; }, { signal });
  canvas.addEventListener("pointerleave", () => { pointer = null; }, { signal });

  const load = async () => {
    try {
      const response = await fetch("/assets/home-dots.json", { signal });
      if (!response.ok) return;
      scenes = buildScenes(await response.json());
      position = scenes[scene].map(([x, y]) => [x, y]);
      sceneStart = performance.now();
      wake();
    } catch {
      // Without the dots, the titles and links below still work.
    }
  };

  let requested = false;
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) return;
    sceneStart = performance.now();
    if (requested) return wake();
    requested = true;
    load();
  }, { rootMargin: "200px" });
  seen.observe(canvas);

  const resized = new ResizeObserver(wake);
  resized.observe(canvas);

  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    seen.disconnect();
    resized.disconnect();
  });

  updatePlay();
}
