/** Homepage particle scenes. Pure geometry: no DOM, timers or rendering.
 * Coordinates are centered around (0, 0); new scenes should fit roughly
 * within x ±0.5 and y ±0.32. Tone is an index into the renderer's palette.
 */
export type Dot = [x: number, y: number, tone: number];

export interface DotData {
  galaxy: Dot[];
  map: Dot[];
  /** Number of events in each era of the timeline. */
  periods: number[];
}

export interface ParticleScene {
  about: string;
  /** Optional homepage caption title. Defaults to the featured project's short title or title. */
  title?: string;
  /** Opt into both the homepage carousel and its visual-page list. */
  showOnHome?: boolean;
  /** Fetch home-dots.json only if a selected generator uses its precomputed data. */
  requiresData?: boolean;
  /** Lower values appear first; unranked selected projects follow in featured order. */
  order?: number;
  build: (data: DotData) => Dot[];
}

export const PARTICLE_COUNT = 2200;
export const TONES = ["#6f9fcb", "#dba95c", "#d98873", "#8d99aa", "#a08fd0", "#74b08d", "#d08fae", "#5fa3ad"];
const TURN = Math.PI * 2;
type Point = readonly [number, number];

const each = (dot: (i: number) => Dot): Dot[] =>
  Array.from({ length: PARTICLE_COUNT }, (_, i) => dot(i));

/** Seeded samples keep each illustration stable across page loads. */
function illustration(seed: number, dot: (i: number, random: () => number) => Dot): Dot[] {
  let state = seed;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return each((i) => dot(i, random));
}

function disk(random: () => number, center: Point, radius: number, tone: number): Dot {
  const angle = random() * TURN;
  const r = radius * Math.sqrt(random());
  return [center[0] + Math.cos(angle) * r, center[1] + Math.sin(angle) * r, tone];
}

function line(random: () => number, a: Point, b: Point, tone: number, width = 0.008): Dot {
  const t = random();
  return [a[0] + (b[0] - a[0]) * t + (random() - 0.5) * width,
    a[1] + (b[1] - a[1]) * t + (random() - 0.5) * width, tone];
}

// The original four data-driven / procedural shapes are unchanged.
export function youtubeGalaxy({ galaxy }: DotData): Dot[] {
  return galaxy.map(([x, y, tone]) => [x / 1600, y / 1600, tone]);
}

export function sppgMap({ map }: DotData): Dot[] {
  return map.map(([x, y, size]) => [x / 1000, y / 1000, [3, 0, 1, 2][size]]);
}

export function nusantaraLanguages(): Dot[] {
  const languages = 718;
  return each((i) => {
    const k = i % languages;
    const angle = k * 2.39996;
    const radius = 0.3 * Math.sqrt(k / languages);
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, Math.floor(((angle % TURN) / TURN) * TONES.length)];
  });
}

export function nusantaraTimeline({ periods }: DotData): Dot[] {
  const events = periods.flatMap((total, era) =>
    Array.from({ length: total }, (_, j) => ({ x: -0.5 + (era + (j + 0.5) / total) / periods.length, era, j })),
  );
  return each((i) => {
    if (i % 5 < 2) {
      const x = i / PARTICLE_COUNT;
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
  });
}

// The following are topic-specific illustrations, not measured results.
// Their captions explicitly identify them as illustrative.
export function mediaElection(): Dot[] {
  const nodes: Point[] = [[-0.36, -0.18], [-0.36, 0.18], [0, 0], [0.36, -0.18], [0.36, 0.18]];
  const edges = [[0, 2], [1, 2], [2, 3], [2, 4], [0, 3], [1, 4]];
  return illustration(11, (i, r) => {
    if (i % 5 < 3) {
      const n = Math.floor(i / 5) % nodes.length;
      return disk(r, nodes[n], n === 2 ? 0.075 : 0.052, n);
    }
    const [a, b] = edges[i % edges.length];
    return line(r, nodes[a], nodes[b], 3);
  });
}

export function goodNewsGarden(): Dot[] {
  return illustration(12, (i, r) => {
    const flower = i % 7;
    const x = (flower - 3) * 0.137;
    const top = -0.10 - 0.12 * Math.sin(flower * 1.7) ** 2;
    if (i % 5 === 0) return line(r, [x, 0.25], [x, top], 5, 0.013);
    const a = r() * TURN;
    const radius = 0.069 * (0.52 + 0.48 * Math.cos(5 * a) ** 2) * Math.sqrt(r());
    return [x + radius * Math.cos(a), top + radius * Math.sin(a), [1, 6, 2, 4, 1, 6, 2][flower]];
  });
}

export function jakartaJobs(): Dot[] {
  return illustration(13, (i, r) => {
    const col = i % 9;
    const row = Math.floor(i / 9) % 5;
    const width = [0.07, 0.085, 0.055, 0.075, 0.095][row];
    return [(col - 4) * 0.109 + (r() - 0.5) * width, (row - 2) * 0.102 + (r() - 0.5) * 0.064, row];
  });
}

export function nationalBudget(): Dot[] {
  return illustration(14, (i, r) => {
    const column = i % 10;
    const layer = Math.floor(i / 10) % 3;
    const height = 0.18 + column * 0.035;
    return [(column - 4.5) * 0.095 + (r() - 0.5) * 0.064, 0.25 - height * (layer + r()) / 3, [0, 1, 5][layer]];
  });
}

export function economyEnvironment(): Dot[] {
  return illustration(15, (i, r) => {
    const x = (r() - 0.5) * 0.9;
    const group = i % 2;
    return [x, (group === 0 ? -0.32 : 0.32) * x + (r() - 0.5) * 0.23, group === 0 ? 1 : 5];
  });
}

export function electionSearchTrends(): Dot[] {
  return illustration(16, (i, r) => {
    const t = r();
    const group = i % 2;
    const y = group === 0
      ? -0.14 * Math.sin(6 * Math.PI * t) - 0.08 * Math.sin(13 * t)
      : 0.12 * Math.sin(4 * Math.PI * t + 1.7) + 0.06;
    return [t * 0.94 - 0.47, y + (r() - 0.5) * 0.025, group === 0 ? 0 : 2];
  });
}

export function esgPerception(): Dot[] {
  const centers: Point[] = [[-0.16, -0.06], [0.16, -0.06], [0, 0.15]];
  return illustration(17, (i, r) => {
    const group = i % 3;
    const angle = r() * TURN;
    const radius = 0.14 + 0.035 * (r() - 0.5);
    return [centers[group][0] + Math.cos(angle) * radius, centers[group][1] + Math.sin(angle) * radius, [5, 0, 1][group]];
  });
}

export function exchangeTrend(): Dot[] {
  return illustration(18, (i, r) => {
    const t = r();
    const x = t * 0.94 - 0.47;
    const y = 0.16 - 0.32 * t + 0.07 * Math.sin(t * 37) + 0.035 * Math.sin(t * 83);
    return [x, y + (r() - 0.5) * (i % 5 === 0 ? 0.08 : 0.015), i % 5 === 0 ? 3 : 1];
  });
}

export function goodNewsBibliometrics(): Dot[] {
  return illustration(19, (i, r) => {
    const group = i % 8;
    const angle = group * TURN / 8;
    const center: Point = [Math.cos(angle) * 0.29, Math.sin(angle) * 0.22];
    if (i % 5 === 0) return line(r, [0, 0], center, 3, 0.013);
    if (i % 7 === 0) return disk(r, [0, 0], 0.055, 1);
    return disk(r, center, 0.055, group);
  });
}

export function hoaxNarrative(): Dot[] {
  const clusters: Point[] = [[-0.38, 0.12], [-0.20, -0.13], [0, 0.10], [0.19, -0.15], [0.38, 0.10]];
  return illustration(20, (i, r) => {
    const n = i % clusters.length;
    if (i % 4 === 0) return line(r, clusters[n], clusters[(n + 1) % clusters.length], 3, 0.018);
    return disk(r, clusters[n], [0.065, 0.115, 0.080, 0.10, 0.06][n], [2, 4, 1, 0, 6][n]);
  });
}

export function hoaxTopics(): Dot[] {
  const clusters: Point[] = [[-0.31, -0.15], [-0.08, -0.19], [0.23, -0.12], [-0.25, 0.16], [0.02, 0.13], [0.32, 0.16]];
  return illustration(21, (i, r) => {
    const group = i % clusters.length;
    return disk(r, clusters[group], [0.095, 0.064, 0.10, 0.07, 0.105, 0.065][group], group);
  });
}

export function hoaxTextNetwork(): Dot[] {
  return illustration(22, (i, r) => {
    const group = Math.floor(i / 4) % 10;
    const angle = group * TURN / 10;
    const center: Point = [Math.cos(angle) * 0.40, Math.sin(angle) * 0.24];
    const next: Point = [Math.cos(angle + TURN / 10) * 0.40, Math.sin(angle + TURN / 10) * 0.24];
    if (i % 4 === 0) return disk(r, center, 0.028, group % 8);
    if (i % 4 === 1) return line(r, center, next, 4, 0.005);
    return line(r, center, [Math.cos(angle * 2) * 0.09, Math.sin(angle * 2) * 0.09], group % 8, 0.006);
  });
}

export function hoaxSentiment(): Dot[] {
  return illustration(23, (i, r) => {
    const group = i % 3;
    const x = (r() - 0.5) * 0.84;
    const envelope = 0.018 + 0.055 * Math.sin((x + 0.42) / 0.84 * Math.PI) ** 2;
    return [x, (group - 1) * 0.18 + (r() - 0.5) * envelope * 2, [5, 3, 2][group]];
  });
}

export function greenFinanceSurvey(): Dot[] {
  return illustration(24, (i, r) => {
    const row = i % 6;
    const y = (row - 2.5) * 0.095;
    if (i % 5 < 2) {
      const start: Point = [-0.42, y];
      return i % 2 === 0 ? line(r, start, [-0.39, y + 0.025], 5, 0.01)
        : line(r, [-0.39, y + 0.025], [-0.335, y - 0.035], 5, 0.01);
    }
    return line(r, [-0.25, y], [0.24 + 0.13 * Math.sin(row * 2), y], 7, 0.019);
  });
}

export function greenFinanceQuantitative(): Dot[] {
  return illustration(25, (i, r) => {
    const x = (r() - 0.5) * 0.88;
    if (i % 5 === 0) return [x, -0.43 * x + (r() - 0.5) * 0.012, 1];
    return [x, -0.43 * x + (r() - 0.5) * 0.20, 5];
  });
}

export function greenFinanceCrossTab(): Dot[] {
  return illustration(26, (i, r) => {
    const row = i % 5;
    const col = Math.floor(i / 5) % 7;
    const radius = 0.018 + 0.022 * ((row * 3 + col * 5) % 7) / 6;
    return disk(r, [(col - 3) * 0.13, (row - 2) * 0.115], radius, [5, 7, 0, 1, 3][(row + col) % 5]);
  });
}

export function humanCapital(): Dot[] {
  return illustration(27, (i, r) => {
    const group = i % 5;
    const angle = r() * TURN;
    const radius = 0.065 + group * 0.048 + (r() - 0.5) * 0.014;
    const sweep = angle * (0.62 + group * 0.07);
    return [Math.cos(sweep - Math.PI / 2) * radius, Math.sin(sweep - Math.PI / 2) * radius, [0, 5, 1, 4, 7][group]];
  });
}
