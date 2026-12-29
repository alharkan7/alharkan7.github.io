import type { ParticleScene } from "./visual-particles.ts";
import * as shapes from "./visual-particles.ts";

export const visualsPageSize = 10;

const sortByDate = false;

interface FeaturedProject {
  title: string;
  /** Used where space is tight, such as the home page. */
  shortTitle?: string;
  subtitle: string;
  type: string;
  date: string;
  url: string;
  coverImage: string;
  /** Each featured page supplies its own homepage particle geometry. */
  particle: ParticleScene;
}

const rawProjects: FeaturedProject[] = [
  {
    title: "My YouTube Galaxy",
    subtitle: "",
    type: "visualization",
    date: "2026-07-03",
    url: "/youtube-galaxy",
    particle: { build: shapes.youtubeGalaxy, about: "4,985 videos I’ve watched. Similar ones sit close together.", requiresData: true },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/youtube-galaxy.png",
  },
  {
    title: "1.600.000 Tahun Sejarah Nusantara",
    subtitle: "",
    type: "visualization",
    date: "2026-01-16",
    url: "/vast-timeline",
    particle: { build: shapes.nusantaraTimeline, about: "Eight eras, from Homo erectus to today.", requiresData: true },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/linimasa-nusantara.png",
  },
  {
    title: "Kekayaan Bahasa Nusantara",
    subtitle: "",
    type: "visualization",
    date: "2026-02-17",
    url: "/bahasa-nusantara",
    particle: { build: shapes.nusantaraLanguages, about: "The 718 languages of the Indonesian archipelago." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/bahasa-nusantara.png?updatedAt=1771319978903",
  },
  {
    title: "Media Effects on Election",
    subtitle: "",
    type: "research",
    date: "2026-02-24",
    url: "/media-effects-election",
    particle: { build: shapes.mediaElection, about: "Illustrative pathways between media and election outcomes.", showOnHome: true, order: 0 },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/media-election-2019.png",
  },
  {
    title: "Good News Garden - Playful Narrative 3D Network",
    shortTitle: "Good News Garden",
    subtitle: "",
    type: "visualization",
    date: "2026-02-08",
    url: "/goodnews-garden",
    particle: { build: shapes.goodNewsGarden, about: "Illustrative flowers representing clusters of good-news narratives.", showOnHome: true, order: 2 },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/goodnews-garden.png",
  },
  {
    title: "Sebaran SPPG se-Indonesia (Peta 3D)",
    subtitle: "",
    type: "visualization",
    date: "2026-06-05",
    url: "/sebaran-sppg",
    particle: { build: shapes.sppgMap, about: "30,231 SPPG locations across Indonesia, on a 3D map.", title: "Sebaran SPPG se-Indonesia", requiresData: true },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/sebaran-lokasi-sppg.png",
  },
  {
    title: "Jakarta Job Market Analysis (19K+ Vacancies)",
    shortTitle: "Jakarta Job Market Analysis",
    subtitle: "",
    type: "analysis",
    date: "2026-02-04",
    url: "/labor-market-analysis",
    particle: { build: shapes.jakartaJobs, about: "Illustrative mosaic of Jakarta’s job vacancies.", showOnHome: true, order: 1 },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/job-market-analysis-2.png",
  },
  {
    title: "National Budget Progression",
    subtitle: "",
    type: "visualization",
    date: "2026-02-21",
    url: "/national-budget",
    particle: { build: shapes.nationalBudget, about: "Illustrative stacked bars representing the progression of the national budget.", showOnHome: true, order: 4 },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/national-budget.png",
  },
  {
    title: "Economic Growth vs Environmental Impact",
    subtitle: "",
    type: "analysis",
    date: "2026-01-02",
    url: "/pdrb-iklh",
    particle: { build: shapes.economyEnvironment, about: "Illustrative scatter of economic and environmental indicators.", showOnHome: true, order: 6 },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/pdrb-iklh.png",
  },
  {
    title: "Google Trends' Election Prediction Power",
    subtitle: "",
    type: "analysis",
    date: "2026-03-10",
    url: "/google-trends-prediction",
    particle: { build: shapes.electionSearchTrends, about: "Illustrative search-interest and election signals.", showOnHome: true, order: 5 },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/google-trends-election.png",
  },
  {
    title: "ESG Perception Analysis",
    subtitle: "",
    type: "research",
    date: "2026-03-17",
    url: "/esg-perception",
    particle: { build: shapes.esgPerception, about: "Illustrative rings for environmental, social and governance perceptions.", showOnHome: true, order: 7 },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/esg-perception.png",
  },
  {
    title: "IDR Exchange Trend",
    subtitle: "",
    type: "visualization",
    date: "2026-03-19",
    url: "/idr-exchange",
    particle: { build: shapes.exchangeTrend, about: "Illustrative fluctuations of the rupiah exchange rate." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/idr-exchange.png",
  },
  {
    title: "Good News - Bibliometrics Analysis",
    subtitle: "",
    type: "analysis",
    date: "2026-02-10",
    url: "/goodnews-bibliometrics",
    particle: { build: shapes.goodNewsBibliometrics, about: "Illustrative clusters of publications and their connections." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/goodnews-bibliometrics-2.png",
  },
  {
    title: "TurnBackHoax Analysis of 2025: Narrative 3D Network",
    shortTitle: "Hoaxes of 2025, a 3D Network",
    subtitle: "",
    type: "visualization",
    date: "2026-01-21",
    url: "/hoax-network",
    particle: { build: shapes.hoaxNarrative, about: "Illustrative linked clusters of hoax narratives.", showOnHome: true, order: 3 },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/hoax-2025-network.png",
  },
  {
    title: "TurnBackHoax Analysis of 2024 (Topic Modeling)",
    subtitle: "",
    type: "research",
    date: "2025-11-24",
    url: "/turnbackhoax-analysis",
    particle: { build: shapes.hoaxTopics, about: "Illustrative islands of hoax topics." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/hoax-2024-topic-modeling.png",
  },
  {
    title: "TurnBackHoax Analysis of 2024: Text Network",
    subtitle: "",
    type: "visualization",
    date: "2025-11-25",
    url: "/turnbackhoax-text-network",
    particle: { build: shapes.hoaxTextNetwork, about: "Illustrative network of connected terms." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/hoax-2024-network.png",
  },
  {
    title: "TurnBackHoax Analysis of 2024: Sentiment Analysis",
    subtitle: "",
    type: "analysis",
    date: "2025-11-25",
    url: "/turnbackhoax-sentiment-analysis",
    particle: { build: shapes.hoaxSentiment, about: "Illustrative bands of positive, neutral and negative sentiment." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/hoax-2024-sentiment-chart.png",
  },
  {
    title: "Green Financing for SMEs - Survey Report",
    subtitle: "",
    type: "analysis",
    date: "2026-01-16",
    url: "/BRIN-Survey-Report",
    particle: { build: shapes.greenFinanceSurvey, about: "Illustrative survey responses on green financing for SMEs." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/green-finance-2.png",
  },
  {
    title: "Green Financing for SMEs - Quantitative Analysis",
    subtitle: "",
    type: "analysis",
    date: "2026-01-16",
    url: "/BRIN-Quantitative-Analysis",
    particle: { build: shapes.greenFinanceQuantitative, about: "Illustrative scatter and fitted line for quantitative analysis." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/green-finance-1.png",
  },
  {
    title: "Green Financing for SMEs - CrossTab Analysis",
    subtitle: "",
    type: "analysis",
    date: "2026-01-18",
    url: "/BRIN-CrossTab-Analysis",
    particle: { build: shapes.greenFinanceCrossTab, about: "Illustrative cross-tabulation of green-financing variables." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/green-finance-3.png",
  },
  {
    title: "Human Capital Development Plan Dashboard",
    subtitle: "",
    type: "analysis",
    date: "2026-03-01",
    url: "/hcdp-dashboard",
    particle: { build: shapes.humanCapital, about: "Illustrative dashboard rings for human-capital development indicators." },
    coverImage: "https://ik.imagekit.io/raihankalla/research_section_cover/hcdp-dashboard.png",
  }
];

export const featuredProjects = sortByDate
  ? [...rawProjects].sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())
  : rawProjects;

/** One curated selection, shared by the homepage cover list and particle carousel. */
export const homeVisualProjects = featuredProjects
  .filter((project) => project.particle.showOnHome === true)
  .sort((a, b) => (a.particle.order ?? Number.MAX_SAFE_INTEGER) - (b.particle.order ?? Number.MAX_SAFE_INTEGER));
