import { homeVisualProjects } from "../../content/featured.ts";
import { PARTICLE_COUNT, TONES, type Dot, type DotData } from "../../content/visual-particles.ts";

const SCENE_MS = 6500;
const TURN = Math.PI * 2;

const projectsByUrl = new Map(homeVisualProjects.map((project) => [project.url, project]));

/** Resolve by URL, not a hardcoded position in a parallel scene array. */
function buildScenes(captions: HTMLElement[], data: DotData): Dot[][] {
  return captions.map((caption) => {
    const project = projectsByUrl.get(caption.dataset.scene ?? "");
    if (!project) throw new Error("Unknown homepage particle scene");
    const dots = project.particle.build(data);
    if (dots.length !== PARTICLE_COUNT || dots.some(([x, y, tone]) =>
      !Number.isFinite(x) || !Number.isFinite(y) || !Number.isInteger(tone) || tone < 0 || tone >= TONES.length)) {
      throw new Error(`Invalid particle geometry for ${project.url}`);
    }
    return dots;
  });
}

export function startParticles(section: HTMLElement, signal: AbortSignal) {
  const canvas = section.querySelector("canvas");
  const context = canvas?.getContext("2d");
  const play = section.querySelector<HTMLButtonElement>("[data-play]");
  const captions = [...section.querySelectorAll<HTMLElement>("[data-scene]")];
  if (!canvas || !context || !play || !captions.length) return;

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
      let data: DotData = { galaxy: [], map: [], periods: [] };
      if (captions.some((caption) => projectsByUrl.get(caption.dataset.scene ?? "")?.particle.requiresData)) {
        const response = await fetch("/assets/home-dots.json", { signal });
        if (!response.ok) return;
        data = await response.json();
      }
      if (signal.aborted) return;
      scenes = buildScenes(captions, data);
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
