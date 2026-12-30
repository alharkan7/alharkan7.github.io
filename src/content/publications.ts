const scholarUser = "ii38bVsAAAAJ";
export const scholarProfileUrl = `https://scholar.google.co.id/citations?user=${scholarUser}&hl=en`;

// Update this list from the profile or its Google Scholar CSV export.
// Each scholarId is the part after the colon in a publication's citation_for_view parameter.
export const publications = [
  {
    title: "Construction of “Sharenting” Reality for Mothers Who Shares Children’s Photos and Videos on Instagram",
    authors: "NR Putri, A Al Harkan, AA Khairunnisa, F Nurintan, MA Ahdiyat",
    year: 2021,
    scholarId: "35N4QoGY0k4C",
  },
  {
    title: "Communication Network Analysis of Negative Campaigns on #BapakHoaxNasional in the 2019 Presidential Election",
    authors: "A Al Harkan, AN Fatimah, DP Erawaty",
    year: 2021,
    scholarId: "lSLTfruPkqcC",
  },
  {
    title: "Predicting the Results of the 2019 Indonesian Presidential Election with Google Trends",
    authors: "A Al Harkan",
    year: 2021,
    scholarId: "vV6vV6tmYwMC",
  },
  {
    title: "Media Effects on Voter Turnout and Vote Direction: Analysis of Voter Behavior in the 2019 Indonesian Legislative General Election",
    authors: "A Al Harkan",
    year: 2020,
    scholarId: "RYcK_YlVTxYC",
  },
  {
    title: "Khalayak Twitter Aksi “Reuni 212” 2018: Jaringan Virtual Community dan Digital Masquerading",
    authors: "A Al Harkan",
    year: 2019,
    scholarId: "RGFaLdJalmkC",
  },
].map(({ scholarId, ...publication }) => ({
  ...publication,
  url: `${scholarProfileUrl}&view_op=view_citation&citation_for_view=${scholarUser}:${scholarId}`,
}));
