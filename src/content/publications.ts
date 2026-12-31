const scholarUser = "ii38bVsAAAAJ";
export const scholarProfileUrl = `https://scholar.google.co.id/citations?user=${scholarUser}&hl=en`;

type Publication = {
  title: string;
  authors: string;
  year: number;
} & ({ url: string; scholarId?: string } | { url?: string; scholarId: string });

// Fill in url to override the Google Scholar link.
// Each scholarId is the part after the colon in a publication's citation_for_view parameter.
const publicationEntries: Publication[] = [
  {
    title: "Construction of “Sharenting” Reality for Mothers Who Shares Children’s Photos and Videos on Instagram",
    authors: "NR Putri, A Al Harkan, AA Khairunnisa, F Nurintan, MA Ahdiyat",
    year: 2021,
    scholarId: "35N4QoGY0k4C",
    url: "https://doi.org/10.2991/assehr.k.210531.099",
  },
  {
    title: "Communication Network Analysis of Negative Campaigns on #BapakHoaxNasional in the 2019 Presidential Election",
    authors: "A Al Harkan, AN Fatimah, DP Erawaty",
    year: 2021,
    scholarId: "lSLTfruPkqcC",
    url: "https://doi.org/10.2991/assehr.k.210531.002",
  },
  {
    title: "Predicting the Results of the 2019 Indonesian Presidential Election with Google Trends",
    authors: "A Al Harkan",
    year: 2021,
    scholarId: "vV6vV6tmYwMC",
    url: "https://doi.org/10.2991/assehr.k.210531.001",
  },
  {
    title: "Media Effects on Voter Turnout and Vote Direction: Analysis of Voter Behavior in the 2019 Indonesian Legislative General Election",
    authors: "A Al Harkan",
    year: 2020,
    scholarId: "RYcK_YlVTxYC",
    url: "https://lib.ui.ac.id/detail?id=20499855",
  },
  {
    title: "Khalayak Twitter Aksi “Reuni 212” 2018: Jaringan Virtual Community dan Digital Masquerading",
    authors: "A Al Harkan",
    year: 2019,
    scholarId: "RGFaLdJalmkC",
    url: "https://doi.org/10.23917/komuniti.v10i2.7360",
  },
];

export const publications = publicationEntries.map(({ url, scholarId, ...publication }) => ({
  ...publication,
  url: url?.trim() || `${scholarProfileUrl}&view_op=view_citation&citation_for_view=${scholarUser}:${scholarId}`,
}));
