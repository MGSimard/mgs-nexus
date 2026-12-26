import type { Bookmark } from "@/lib/snapshots";

export const tags = [] as const satisfies readonly string[];

type SavedBookmark = Bookmark & {
  tags?: readonly (typeof tags)[number][];
};

export const bookmarks: readonly SavedBookmark[] = [
  { url: "https://x.com/theo/status/2136193752117252340" },
  { url: "https://x.com/aidenybai/status/2133966772655013988" },
  { url: "https://x.com/emilkowalski/status/2132510977698783668" },
  { url: "https://x.com/creativemints/status/2075616508655354265" },
  { url: "https://x.com/stephanlivera/status/2103315922098470926" },
  { url: "https://x.com/kitlangton/status/2103884479710523586" },
  { url: "https://x.com/artofallan/status/2042862642705109051" },
  { url: "https://x.com/yahyavision/status/2077383932992266268" },
  { url: "https://x.com/shadcn/status/2077070695465443707" },
  { url: "https://x.com/tan_stack/status/2074167056480473560" },
  { url: "https://x.com/iamncdai/status/2025198433435615341" },
  { url: "https://x.com/MozDevNet/status/2030750431455092784" },
  { url: "https://x.com/taylor_sntx/status/2031015767387316250" },
  { url: "https://x.com/BenjDicken/status/2034411709277081912" },
  { url: "https://x.com/vercel/status/2034716745802346659" },
  { url: "https://x.com/PlanetScale/status/2011853851654275368" },
  { url: "https://x.com/mihirtwt/status/2037418339493102044" },
  { url: "https://x.com/feross/status/2038867034419982449" },
  { url: "https://x.com/BenjDicken/status/2038986930634068253" },
  { url: "https://x.com/define_app/status/2039413854979948896" },
  { url: "https://x.com/gunnargray/status/2021273849485005026" },
  { url: "https://x.com/praveenisomer/status/2042928145343349068" },
  { url: "https://x.com/emirayaaz/status/1931827480073019740" },
  { url: "https://x.com/raul_dronca/status/2023341511375737291" },
  { url: "https://x.com/aaronmahlke/status/2023466163234365667" },
  { url: "https://x.com/loseva_pro/status/2023416480759705888" },
  { url: "https://x.com/jh3yy/status/1973758534761521292" },
  { url: "https://x.com/lifeofmansoor/status/2036367122117566674" },
  { url: "https://x.com/DrapzDZN/status/2036760002548138308" },
  { url: "https://x.com/pdotcv/status/2036775214160232717" },
  { url: "https://x.com/_chenglou/status/2037713766205608234" },
  { url: "https://x.com/rincidium/status/2015930122776564113" },
  { url: "https://x.com/ctnicholasdev/status/2018354238867591321" },
  { url: "https://x.com/viktoroddy/status/2018645043909939419" },
  { url: "https://x.com/viktorhofte/status/2018725322712027255" },
  { url: "https://x.com/diegohaz/status/2019751466169229542" },
  { url: "https://x.com/sorenblank/status/2021671940646482267" },
  { url: "https://x.com/jh3yy/status/2024146610398130486" },
];
