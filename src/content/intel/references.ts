type NamedLink = { label: string; url: `https://${string}` };

type SavedImage = {
  src: `./references/${string}.webp`;
  alt: string;
  cover?: number;
};

type SavedReference = {
  id: string;
  name: string;
  ground: `#${string}`;
  ink: `#${string}`;
  links: readonly NamedLink[];
  sections: readonly {
    title: string;
    links: readonly NamedLink[];
    images: readonly SavedImage[];
  }[];
};

export const references: readonly SavedReference[] = [
  {
    id: "creative-mints",
    name: "Creative Mints",
    ground: "#c2d8c5",
    ink: "#232323",
    links: [
      { label: "x.com/creativemints", url: "https://x.com/creativemints/" },
      { label: "creativemints.com", url: "https://creativemints.com/" },
      { label: "dribbble.com/creativemints", url: "https://dribbble.com/creativemints/" },
      { label: "behance.net/creativemints", url: "https://www.behance.net/creativemints/" },
    ],
    sections: [
      {
        title: "MISC",
        links: [],
        images: [
          { src: "./references/creative-mints/creative-mints-1.webp", alt: "Creative Mints 1", cover: 2 },
          { src: "./references/creative-mints/creative-mints-2.webp", alt: "Creative Mints 2", cover: 6 },
          { src: "./references/creative-mints/creative-mints-3.webp", alt: "Creative Mints 3", cover: 3 },
          { src: "./references/creative-mints/creative-mints-4.webp", alt: "Creative Mints 4", cover: 4 },
          { src: "./references/creative-mints/creative-mints-5.webp", alt: "Creative Mints 5", cover: 7 },
          { src: "./references/creative-mints/creative-mints-6.webp", alt: "Creative Mints 6", cover: 8 },
          { src: "./references/creative-mints/creative-mints-7.webp", alt: "Creative Mints 7", cover: 5 },
          { src: "./references/creative-mints/creative-mints-8.webp", alt: "Creative Mints 8", cover: 9 },
          { src: "./references/creative-mints/creative-mints-9.webp", alt: "Creative Mints 9", cover: 1 },
          { src: "./references/creative-mints/creative-mints-10.webp", alt: "Creative Mints 10" },
          { src: "./references/creative-mints/creative-mints-11.webp", alt: "Creative Mints 11" },
          { src: "./references/creative-mints/creative-mints-12.webp", alt: "Creative Mints 12" },
          { src: "./references/creative-mints/creative-mints-13.webp", alt: "Creative Mints 13" },
          { src: "./references/creative-mints/creative-mints-14.webp", alt: "Creative Mints 14" },
          { src: "./references/creative-mints/creative-mints-15.webp", alt: "Creative Mints 15" },
          { src: "./references/creative-mints/creative-mints-16.webp", alt: "Creative Mints 16" },
        ],
      },
    ],
  },
  {
    id: "dmitry-kurash",
    name: "Dmitry Kurash",
    ground: "#ffffff",
    ink: "#16161a",
    links: [{ label: "x.com/DmitryKurash", url: "https://x.com/DmitryKurash/" }],
    sections: [
      {
        title: "MISC",
        links: [],
        images: [
          { src: "./references/dmitry-kurash/dmitry-kurash-1.webp", alt: "Dmitry Kurash 1", cover: 5 },
          { src: "./references/dmitry-kurash/dmitry-kurash-2.webp", alt: "Dmitry Kurash 2", cover: 6 },
          { src: "./references/dmitry-kurash/dmitry-kurash-3.webp", alt: "Dmitry Kurash 3", cover: 7 },
          { src: "./references/dmitry-kurash/dmitry-kurash-4.webp", alt: "Dmitry Kurash 4", cover: 3 },
          { src: "./references/dmitry-kurash/dmitry-kurash-5.webp", alt: "Dmitry Kurash 5", cover: 1 },
          { src: "./references/dmitry-kurash/dmitry-kurash-6.webp", alt: "Dmitry Kurash 6", cover: 4 },
          { src: "./references/dmitry-kurash/dmitry-kurash-7.webp", alt: "Dmitry Kurash 7", cover: 8 },
          { src: "./references/dmitry-kurash/dmitry-kurash-8.webp", alt: "Dmitry Kurash 8", cover: 2 },
        ],
      },
    ],
  },
  {
    id: "james-lee",
    name: "James Lee",
    ground: "#120203",
    ink: "#f6b4ac",
    links: [
      { label: "x.com/jameslee03", url: "https://x.com/jameslee03/" },
      { label: "youtube.com/@JamesLee", url: "https://www.youtube.com/@JamesLee/" },
    ],
    sections: [
      {
        title: "BREAKING UP WITH ADOBE",
        links: [],
        images: [
          { src: "./references/james-lee/adobe-1.webp", alt: "BREAKING UP WITH ADOBE 1", cover: 1 },
          { src: "./references/james-lee/adobe-2.webp", alt: "BREAKING UP WITH ADOBE 2", cover: 2 },
          { src: "./references/james-lee/adobe-3.webp", alt: "BREAKING UP WITH ADOBE 3", cover: 3 },
          { src: "./references/james-lee/adobe-4.webp", alt: "BREAKING UP WITH ADOBE 4", cover: 6 },
          { src: "./references/james-lee/adobe-5.webp", alt: "BREAKING UP WITH ADOBE 5", cover: 7 },
          { src: "./references/james-lee/adobe-6.webp", alt: "BREAKING UP WITH ADOBE 6", cover: 5 },
          { src: "./references/james-lee/adobe-7.webp", alt: "BREAKING UP WITH ADOBE 7", cover: 4 },
          { src: "./references/james-lee/adobe-8.webp", alt: "BREAKING UP WITH ADOBE 8", cover: 8 },
        ],
      },
    ],
  },
  {
    id: "kyle-anthony-miller",
    name: "Kyle Anthony Miller",
    ground: "#e97125",
    ink: "#1a1714",
    links: [
      { label: "x.com/kyleanthony", url: "https://x.com/kyleanthony/" },
      { label: "brasshands.com", url: "https://brasshands.com/" },
    ],
    sections: [
      {
        title: "CATHEDRAL THERAPEUTICS",
        links: [],
        images: [
          {
            src: "./references/kyle-anthony-miller/cathedral-therapeutics-1.webp",
            alt: "Cathedral Therapeutics 1",
            cover: 5,
          },
          { src: "./references/kyle-anthony-miller/cathedral-therapeutics-2.webp", alt: "Cathedral Therapeutics 2" },
          { src: "./references/kyle-anthony-miller/cathedral-therapeutics-3.webp", alt: "Cathedral Therapeutics 3" },
          { src: "./references/kyle-anthony-miller/cathedral-therapeutics-4.webp", alt: "Cathedral Therapeutics 4" },
        ],
      },
      {
        title: "FACTORY",
        links: [],
        images: [
          { src: "./references/kyle-anthony-miller/factory-1.webp", alt: "Factory 1", cover: 6 },
          { src: "./references/kyle-anthony-miller/factory-2.webp", alt: "Factory 2" },
          { src: "./references/kyle-anthony-miller/factory-3.webp", alt: "Factory 3" },
          { src: "./references/kyle-anthony-miller/factory-4.webp", alt: "Factory 4" },
        ],
      },
      {
        title: "SYNTHETIC",
        links: [],
        images: [
          { src: "./references/kyle-anthony-miller/synthetic-1.webp", alt: "Synthetic 1", cover: 7 },
          { src: "./references/kyle-anthony-miller/synthetic-2.webp", alt: "Synthetic 2", cover: 4 },
          { src: "./references/kyle-anthony-miller/synthetic-3.webp", alt: "Synthetic 3" },
          { src: "./references/kyle-anthony-miller/synthetic-4.webp", alt: "Synthetic 4" },
        ],
      },
      {
        title: "UNITED DRONE COMPANY",
        links: [],
        images: [
          {
            src: "./references/kyle-anthony-miller/united-drone-company-1.webp",
            alt: "United Drone Company 1",
            cover: 8,
          },
          { src: "./references/kyle-anthony-miller/united-drone-company-2.webp", alt: "United Drone Company 2" },
          { src: "./references/kyle-anthony-miller/united-drone-company-3.webp", alt: "United Drone Company 3" },
          { src: "./references/kyle-anthony-miller/united-drone-company-4.webp", alt: "United Drone Company 4" },
          {
            src: "./references/kyle-anthony-miller/united-drone-company-5.webp",
            alt: "United Drone Company 5",
            cover: 2,
          },
        ],
      },
      {
        title: "MISC",
        links: [],
        images: [
          { src: "./references/kyle-anthony-miller/misc-1.webp", alt: "Misc 1", cover: 9 },
          { src: "./references/kyle-anthony-miller/misc-2.webp", alt: "Misc 2" },
          { src: "./references/kyle-anthony-miller/misc-3.webp", alt: "Misc 3" },
          { src: "./references/kyle-anthony-miller/misc-4.webp", alt: "Misc 4" },
          { src: "./references/kyle-anthony-miller/misc-5.webp", alt: "Misc 5" },
          { src: "./references/kyle-anthony-miller/misc-6.webp", alt: "Misc 6" },
          { src: "./references/kyle-anthony-miller/misc-7.webp", alt: "Misc 7" },
          { src: "./references/kyle-anthony-miller/misc-8.webp", alt: "Misc 8" },
          { src: "./references/kyle-anthony-miller/misc-9.webp", alt: "Misc 9" },
          { src: "./references/kyle-anthony-miller/misc-10.webp", alt: "Misc 10", cover: 1 },
          { src: "./references/kyle-anthony-miller/misc-11.webp", alt: "Misc 11" },
          { src: "./references/kyle-anthony-miller/misc-12.webp", alt: "Misc 12" },
          { src: "./references/kyle-anthony-miller/misc-13.webp", alt: "Misc 13" },
          { src: "./references/kyle-anthony-miller/misc-14.webp", alt: "Misc 14" },
          { src: "./references/kyle-anthony-miller/misc-15.webp", alt: "Misc 15", cover: 3 },
          { src: "./references/kyle-anthony-miller/misc-16.webp", alt: "Misc 16" },
        ],
      },
    ],
  },
  {
    id: "kuba",
    name: "Kuba",
    ground: "#282534",
    ink: "#ff8a76",
    links: [
      { label: "x.com/kubadesign", url: "https://x.com/kubadesign/" },
      { label: "heykuba.com", url: "https://heykuba.com/" },
    ],
    sections: [
      {
        title: "CYPHER",
        links: [],
        images: [
          { src: "./references/kuba/cypher-1.webp", alt: "CYPHER 1", cover: 2 },
          { src: "./references/kuba/cypher-2.webp", alt: "CYPHER 2", cover: 3 },
          { src: "./references/kuba/cypher-3.webp", alt: "CYPHER 3", cover: 4 },
          { src: "./references/kuba/cypher-4.webp", alt: "CYPHER 4", cover: 6 },
          { src: "./references/kuba/cypher-5.webp", alt: "CYPHER 5", cover: 5 },
          { src: "./references/kuba/cypher-6.webp", alt: "CYPHER 6", cover: 1 },
        ],
      },
    ],
  },
  {
    id: "marathon",
    name: "Marathon",
    ground: "#cbfe00",
    ink: "#0c0f00",
    links: [{ label: "marathonthegame.com", url: "https://www.marathonthegame.com" }],
    sections: [
      {
        title: "Michael Rigley",
        links: [{ label: "MARATHON", url: "https://www.behance.net/gallery/205038723/MARATHON" }],
        images: [
          { src: "./references/marathon/michael-rigley-1.webp", alt: "Michael Rigley 1", cover: 6 },
          { src: "./references/marathon/michael-rigley-2.webp", alt: "Michael Rigley 2" },
          { src: "./references/marathon/michael-rigley-3.webp", alt: "Michael Rigley 3" },
          { src: "./references/marathon/michael-rigley-4.webp", alt: "Michael Rigley 4" },
          { src: "./references/marathon/michael-rigley-5.webp", alt: "Michael Rigley 5", cover: 5 },
          { src: "./references/marathon/michael-rigley-6.webp", alt: "Michael Rigley 6" },
          { src: "./references/marathon/michael-rigley-7.webp", alt: "Michael Rigley 7" },
          { src: "./references/marathon/michael-rigley-8.webp", alt: "Michael Rigley 8" },
          { src: "./references/marathon/michael-rigley-9.webp", alt: "Michael Rigley 9" },
          { src: "./references/marathon/michael-rigley-10.webp", alt: "Michael Rigley 10" },
          { src: "./references/marathon/michael-rigley-11.webp", alt: "Michael Rigley 11" },
          { src: "./references/marathon/michael-rigley-12.webp", alt: "Michael Rigley 12" },
          { src: "./references/marathon/michael-rigley-13.webp", alt: "Michael Rigley 13", cover: 1 },
          { src: "./references/marathon/michael-rigley-14.webp", alt: "Michael Rigley 14" },
          { src: "./references/marathon/michael-rigley-15.webp", alt: "Michael Rigley 15" },
          { src: "./references/marathon/michael-rigley-16.webp", alt: "Michael Rigley 16" },
          { src: "./references/marathon/michael-rigley-17.webp", alt: "Michael Rigley 17" },
          { src: "./references/marathon/michael-rigley-18.webp", alt: "Michael Rigley 18" },
          { src: "./references/marathon/michael-rigley-19.webp", alt: "Michael Rigley 19" },
          { src: "./references/marathon/michael-rigley-20.webp", alt: "Michael Rigley 20" },
          { src: "./references/marathon/michael-rigley-21.webp", alt: "Michael Rigley 21" },
          { src: "./references/marathon/michael-rigley-22.webp", alt: "Michael Rigley 22" },
          { src: "./references/marathon/michael-rigley-23.webp", alt: "Michael Rigley 23" },
          { src: "./references/marathon/michael-rigley-24.webp", alt: "Michael Rigley 24" },
          { src: "./references/marathon/michael-rigley-25.webp", alt: "Michael Rigley 25" },
        ],
      },
      {
        title: "George Varodi",
        links: [
          {
            label: "Marathon Cinematic Trailer",
            url: "https://www.behance.net/gallery/241988427/Marathon-Cinematic-Trailer",
          },
        ],
        images: [
          { src: "./references/marathon/george-varodi-1.webp", alt: "George Varodi 1", cover: 7 },
          { src: "./references/marathon/george-varodi-2.webp", alt: "George Varodi 2", cover: 2 },
          { src: "./references/marathon/george-varodi-3.webp", alt: "George Varodi 3" },
          { src: "./references/marathon/george-varodi-4.webp", alt: "George Varodi 4" },
          { src: "./references/marathon/george-varodi-5.webp", alt: "George Varodi 5" },
        ],
      },
      {
        title: "Samuel Jutras",
        links: [
          {
            label: "SPCTR - Marathon inspired",
            url: "https://www.behance.net/gallery/222908727/SPCTR-Marathon-inspired",
          },
        ],
        images: [
          { src: "./references/marathon/samuel-jutras-1.webp", alt: "Samuel Jutras 1", cover: 8 },
          { src: "./references/marathon/samuel-jutras-2.webp", alt: "Samuel Jutras 2" },
          { src: "./references/marathon/samuel-jutras-3.webp", alt: "Samuel Jutras 3" },
          { src: "./references/marathon/samuel-jutras-4.webp", alt: "Samuel Jutras 4" },
          { src: "./references/marathon/samuel-jutras-5.webp", alt: "Samuel Jutras 5" },
          { src: "./references/marathon/samuel-jutras-6.webp", alt: "Samuel Jutras 6" },
          { src: "./references/marathon/samuel-jutras-7.webp", alt: "Samuel Jutras 7" },
          { src: "./references/marathon/samuel-jutras-8.webp", alt: "Samuel Jutras 8" },
          { src: "./references/marathon/samuel-jutras-9.webp", alt: "Samuel Jutras 9" },
          { src: "./references/marathon/samuel-jutras-10.webp", alt: "Samuel Jutras 10" },
          { src: "./references/marathon/samuel-jutras-11.webp", alt: "Samuel Jutras 11" },
          { src: "./references/marathon/samuel-jutras-12.webp", alt: "Samuel Jutras 12" },
          { src: "./references/marathon/samuel-jutras-13.webp", alt: "Samuel Jutras 13", cover: 3 },
          { src: "./references/marathon/samuel-jutras-14.webp", alt: "Samuel Jutras 14" },
          { src: "./references/marathon/samuel-jutras-15.webp", alt: "Samuel Jutras 15" },
          { src: "./references/marathon/samuel-jutras-16.webp", alt: "Samuel Jutras 16" },
          { src: "./references/marathon/samuel-jutras-17.webp", alt: "Samuel Jutras 17" },
          { src: "./references/marathon/samuel-jutras-18.webp", alt: "Samuel Jutras 18" },
          { src: "./references/marathon/samuel-jutras-19.webp", alt: "Samuel Jutras 19" },
          { src: "./references/marathon/samuel-jutras-20.webp", alt: "Samuel Jutras 20" },
          { src: "./references/marathon/samuel-jutras-21.webp", alt: "Samuel Jutras 21" },
        ],
      },
      {
        title: "Ghassan Habib",
        links: [
          {
            label: "ANTIBODY: A Marathon-Inspired Visual Design",
            url: "https://www.behance.net/gallery/220385101/ANTIBODY-A-Marathon-Inspired-Visual-Design",
          },
        ],
        images: [
          { src: "./references/marathon/ghassan-habib-1.webp", alt: "Ghassan Habib 1", cover: 9 },
          { src: "./references/marathon/ghassan-habib-2.webp", alt: "Ghassan Habib 2", cover: 4 },
          { src: "./references/marathon/ghassan-habib-3.webp", alt: "Ghassan Habib 3" },
          { src: "./references/marathon/ghassan-habib-4.webp", alt: "Ghassan Habib 4" },
          { src: "./references/marathon/ghassan-habib-5.webp", alt: "Ghassan Habib 5" },
          { src: "./references/marathon/ghassan-habib-6.webp", alt: "Ghassan Habib 6" },
          { src: "./references/marathon/ghassan-habib-7.webp", alt: "Ghassan Habib 7" },
          { src: "./references/marathon/ghassan-habib-8.webp", alt: "Ghassan Habib 8" },
          { src: "./references/marathon/ghassan-habib-9.webp", alt: "Ghassan Habib 9" },
          { src: "./references/marathon/ghassan-habib-10.webp", alt: "Ghassan Habib 10" },
          { src: "./references/marathon/ghassan-habib-11.webp", alt: "Ghassan Habib 11" },
          { src: "./references/marathon/ghassan-habib-12.webp", alt: "Ghassan Habib 12" },
          { src: "./references/marathon/ghassan-habib-13.webp", alt: "Ghassan Habib 13" },
          { src: "./references/marathon/ghassan-habib-14.webp", alt: "Ghassan Habib 14" },
        ],
      },
    ],
  },
  {
    id: "msi",
    name: "Mid-Season Invitational",
    ground: "#ea3529",
    ink: "#140b0a",
    links: [],
    sections: [
      {
        title: "MSI 2026",
        links: [
          { label: "MSI 2026 Primer", url: "https://lolesports.com/en-US/news/msi-2026-primer" },
          { label: "@lolesports", url: "https://x.com/lolesports" },
        ],
        images: [
          { src: "./references/msi/msi26-1.webp", alt: "MSI 26 - 1", cover: 1 },
          { src: "./references/msi/msi26-2.webp", alt: "MSI 26 - 2", cover: 7 },
          { src: "./references/msi/msi26-3.webp", alt: "MSI 26 - 3", cover: 9 },
          { src: "./references/msi/msi26-4.webp", alt: "MSI 26 - 4" },
          { src: "./references/msi/msi26-5.webp", alt: "MSI 26 - 5" },
          { src: "./references/msi/msi26-6.webp", alt: "MSI 26 - 6" },
          { src: "./references/msi/msi26-7.webp", alt: "MSI 26 - 7" },
          { src: "./references/msi/msi26-8.webp", alt: "MSI 26 - 8" },
          { src: "./references/msi/msi26-9.webp", alt: "MSI 26 - 9" },
          { src: "./references/msi/msi26-10.webp", alt: "MSI 26 - 10", cover: 2 },
          { src: "./references/msi/msi26-11.webp", alt: "MSI 26 - 11" },
          { src: "./references/msi/msi26-12.webp", alt: "MSI 26 - 12" },
          { src: "./references/msi/msi26-13.webp", alt: "MSI 26 - 13" },
          { src: "./references/msi/msi26-14.webp", alt: "MSI 26 - 14" },
          { src: "./references/msi/msi26-15.webp", alt: "MSI 26 - 15" },
          { src: "./references/msi/msi26-16.webp", alt: "MSI 26 - 16" },
          { src: "./references/msi/msi26-17.webp", alt: "MSI 26 - 17" },
          { src: "./references/msi/msi26-18.webp", alt: "MSI 26 - 18" },
          { src: "./references/msi/msi26-19.webp", alt: "MSI 26 - 19" },
          { src: "./references/msi/msi26-20.webp", alt: "MSI 26 - 20" },
          { src: "./references/msi/msi26-21.webp", alt: "MSI 26 - 21" },
          { src: "./references/msi/msi26-22.webp", alt: "MSI 26 - 22" },
          { src: "./references/msi/msi26-23.webp", alt: "MSI 26 - 23" },
          { src: "./references/msi/msi26-24.webp", alt: "MSI 26 - 24" },
        ],
      },
      {
        title: "MSI 2025",
        links: [
          {
            label: "Riot Games League of Legends - Mid-Season Invitational | BUCK",
            url: "https://buck.co/work/riot-games-msi",
          },
          { label: "MSI-25 – Brands In Motion", url: "https://www.brandsinmotion.xyz/resource/buck-msi25" },
        ],
        images: [
          { src: "./references/msi/msi25-1-poster.webp", alt: "MSI 25 - 1", cover: 6 },
          { src: "./references/msi/msi25-2.webp", alt: "MSI 25 - 2", cover: 8 },
          { src: "./references/msi/msi25-3-poster.webp", alt: "MSI 25 - 3" },
          { src: "./references/msi/msi25-4-poster.webp", alt: "MSI 25 - 4" },
          { src: "./references/msi/msi25-5-poster.webp", alt: "MSI 25 - 5" },
          { src: "./references/msi/msi25-6-poster.webp", alt: "MSI 25 - 6" },
          { src: "./references/msi/msi25-7-poster.webp", alt: "MSI 25 - 7" },
          { src: "./references/msi/msi25-8.webp", alt: "MSI 25 - 8" },
          { src: "./references/msi/msi25-9.webp", alt: "MSI 25 - 9" },
          { src: "./references/msi/msi25-10.webp", alt: "MSI 25 - 10" },
          { src: "./references/msi/msi25-11.webp", alt: "MSI 25 - 11", cover: 4 },
          { src: "./references/msi/msi25-12.webp", alt: "MSI 25 - 12" },
          { src: "./references/msi/msi25-13.webp", alt: "MSI 25 - 13" },
          { src: "./references/msi/msi25-14.webp", alt: "MSI 25 - 14" },
          { src: "./references/msi/msi25-15.webp", alt: "MSI 25 - 15" },
          { src: "./references/msi/msi25-16.webp", alt: "MSI 25 - 16" },
          { src: "./references/msi/msi25-17.webp", alt: "MSI 25 - 17" },
          { src: "./references/msi/msi25-18.webp", alt: "MSI 25 - 18", cover: 3 },
          { src: "./references/msi/msi25-19.webp", alt: "MSI 25 - 19" },
          { src: "./references/msi/msi25-20-poster.webp", alt: "MSI 25 - 20" },
          { src: "./references/msi/msi25-21.webp", alt: "MSI 25 - 21" },
          { src: "./references/msi/msi25-22.webp", alt: "MSI 25 - 22" },
          { src: "./references/msi/msi25-23.webp", alt: "MSI 25 - 23", cover: 5 },
          { src: "./references/msi/msi25-24.webp", alt: "MSI 25 - 24" },
          { src: "./references/msi/msi25-25.webp", alt: "MSI 25 - 25" },
          { src: "./references/msi/msi25-26.webp", alt: "MSI 25 - 26" },
        ],
      },
    ],
  },
  {
    id: "serge-tyutik",
    name: "Serge Tyutik",
    ground: "#afafa3",
    ink: "#171715",
    links: [
      { label: "x.com/tdeser", url: "https://x.com/tdeser/" },
      { label: "growa.studio", url: "https://growa.studio/" },
    ],
    sections: [
      {
        title: "ORYN",
        links: [],
        images: [
          { src: "./references/serge-tyutik/oryn-1.webp", alt: "Oryn 1", cover: 2 },
          { src: "./references/serge-tyutik/oryn-2.webp", alt: "Oryn 2", cover: 1 },
          { src: "./references/serge-tyutik/oryn-3.webp", alt: "Oryn 3", cover: 4 },
          { src: "./references/serge-tyutik/oryn-4.webp", alt: "Oryn 4", cover: 7 },
          { src: "./references/serge-tyutik/oryn-5.webp", alt: "Oryn 5", cover: 9 },
          { src: "./references/serge-tyutik/oryn-6.webp", alt: "Oryn 6" },
          { src: "./references/serge-tyutik/oryn-7.webp", alt: "Oryn 7" },
          { src: "./references/serge-tyutik/oryn-8.webp", alt: "Oryn 8" },
        ],
      },
      {
        title: "SR3",
        links: [],
        images: [
          { src: "./references/serge-tyutik/sr3-1.webp", alt: "SR3 1", cover: 3 },
          { src: "./references/serge-tyutik/sr3-2.webp", alt: "SR3 2", cover: 6 },
          { src: "./references/serge-tyutik/sr3-3.webp", alt: "SR3 3", cover: 5 },
          { src: "./references/serge-tyutik/sr3-4.webp", alt: "SR3 4", cover: 8 },
        ],
      },
    ],
  },
];
