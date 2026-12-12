export const tags = [] as const satisfies readonly string[];

type SavedLink = {
  title: string;
  url: string;
  tags?: readonly (typeof tags)[number][];
};

export const links: readonly SavedLink[] = [
  {
    title: "Anthropic courses",
    url: "https://anthropic.skilljar.com",
  },
  {
    title: "Open source security at Astral",
    url: "https://astral.sh/blog/open-source-security-at-astral",
  },
  {
    title: "Mitigating supply chain attacks",
    url: "https://pnpm.io/supply-chain-security",
  },
  {
    title: "How Google handles JavaScript throughout the indexing process",
    url: "https://vercel.com/blog/how-google-handles-javascript-throughout-the-indexing-process",
  },
  {
    title: "Announcing Neki",
    url: "https://planetscale.com/blog/announcing-neki",
  },
  {
    title: "Web Interface Guidelines",
    url: "https://vercel.com/design/guidelines",
  },
  {
    title: "Building real-time apps with AWS AppSync Events' WebSocket publishing",
    url: "https://aws.amazon.com/blogs/mobile/building-real-time-apps-with-aws-appsync-events-websocket-publishing",
  },
  {
    title: "Offline caching with AWS Amplify, Tanstack, AppSync and MongoDB Atlas",
    url: "https://aws.amazon.com/blogs/mobile/offline-caching-with-aws-amplify-tanstack-appsync-and-mongodb-atlas",
  },
  {
    title: "What is AWS AppSync Events?",
    url: "https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-welcome.html",
  },
  {
    title: "How to animate multiplayer cursors",
    url: "https://liveblocks.io/blog/how-to-animate-multiplayer-cursor",
  },
  {
    title: "Building Bulletproof React Components",
    url: "https://shud.in/thoughts/build-bulletproof-react-components",
  },
  {
    title: "Deploy TanStack Start serverless on AWS",
    url: "https://johanneskonings.dev/blog/2025-11-30-tanstack-start-aws-serverless",
  },
  {
    title: "Base64 & perceived performance",
    url: "https://sorenblank.com/writing/base64-and-perceived-performance",
  },
  {
    title: "Logging Sucks - Your Logs Are Lying To You",
    url: "https://loggingsucks.com",
  },
  {
    title: "Static prerendering support for TanStack Start",
    url: "https://developers.cloudflare.com/changelog/2025-12-19-tanstack-start-prerendering",
  },
  {
    title: "The Beauty of TanStack Router",
    url: "https://tkdodo.eu/blog/the-beauty-of-tan-stack-router",
  },
  {
    title: "The Pocket Guide of Essential YC Advice",
    url: "https://ycombinator.com/library/4D-yc-s-essential-startup-advice",
  },
  {
    title: "Designing with AI",
    url: "https://github.com/adhhamdev/modern-react-guidance",
  },
  {
    title: "Interface Cheat Sheet",
    url: "https://interfaces.dev/cheat-sheet#accessibility",
  },
  {
    title: "Matt Pocock's Skills",
    url: "https://www.aihero.dev/skills",
  },
  {
    title: "Modern Web Guidance (By Chrome)",
    url: "https://developer.chrome.com/docs/modern-web-guidance",
  },
  {
    title: "Taste Skill",
    url: "https://www.tasteskill.dev/",
  },
  {
    title: "Impeccable Skills",
    url: "https://impeccable.style/",
  },
  {
    title: "Emil Kowalski's Skills",
    url: "https://emilkowal.ski/skill/",
  },
  {
    title: "AIHero",
    url: "https://www.aihero.dev/skills/",
  },
  {
    title: "Supahero",
    url: "https://supahero.io/",
  },
  {
    title: "Pryzm",
    url: "https://pryzm.design/",
  },
  {
    title: "Originkit",
    url: "https://www.originkit.dev/",
  },
  {
    title: "Ditther",
    url: "https://www.ditther.com/",
  },
  {
    title: "Excalidraw",
    url: "https://excalidraw.com/",
  },
  {
    title: "tldraw",
    url: "https://www.tldraw.com/",
  },
  {
    title: "Offline tldraw",
    url: "https://offline.tldraw.com/",
  },
  {
    title: "TanStack AI Conversation Mocking",
    url: "https://ui.shadcn.com/docs/helpers/tanstack-ai",
  },
  {
    title: "TanStack AI Voice Recorder",
    url: "https://x.com/tan_stack/status/2074167056480473560",
  },
  {
    title: "Brand Assets Generator",
    url: "https://brand-generator.stoyanov.works",
  },
  {
    title: "Artkit",
    url: "https://artkit.cc",
  },
  {
    title: "ASCII PRO Pack for Davinci Resolve",
    url: "https://skapecreates.gumroad.com/l/xwtwmx",
  },
  {
    title: "Free ASCII Effect for Davinci Resolve",
    url: "https://skapecreates.gumroad.com/l/qouon",
  },
  {
    title: "Valency Graphics",
    url: "https://valencygraphics.com",
  },
  {
    title: "Shader Lab",
    url: "https://shader.zeitwork.com/gradient-dither",
  },
  {
    title: "Dither",
    url: "https://github.com/lenxism/dither",
  },
  {
    title: "AG-UI",
    url: "https://docs.ag-ui.com",
  },
  {
    title: "Observable",
    url: "https://observablehq.com",
  },
  {
    title: "Agent Auth",
    url: "https://agent-auth-protocol.com",
  },
  {
    title: "json-render",
    url: "https://json-render.dev",
  },
  {
    title: "The Agent Skills Directory",
    url: "https://skills.sh",
  },
  {
    title: "ui.sh",
    url: "https://ui.sh",
  },
  {
    title: "Midjourney",
    url: "https://midjourney.com",
  },
  {
    title: "Unicorn Studio",
    url: "https://unicorn.studio",
  },
  {
    title: "Smooth Blur",
    url: "https://smooth-blur.vercel.app",
  },
  {
    title: "Grainrad",
    url: "https://grainrad.com",
  },
  {
    title: "pixelCrash",
    url: "https://pixelcrash.xyz",
  },
  {
    title: "React Spring",
    url: "https://www.react-spring.dev/",
  },
  {
    title: "Motion",
    url: "https://motion.dev/",
  },
  {
    title: "Anime.js",
    url: "https://animejs.com/",
  },
  {
    title: "GSAP",
    url: "https://gsap.com/",
  },
  {
    title: "Beautiful UI",
    url: "https://www.beautifului.dev/",
  },
  {
    title: "Avatars",
    url: "https://avatars.outpacestudios.com/",
  },
  {
    title: "tailark",
    url: "https://tailark.com",
  },
  {
    title: "React Bits",
    url: "https://reactbits.dev",
  },
  {
    title: "mapcn",
    url: "https://mapcn.dev",
  },
  {
    title: "fulldev/ui",
    url: "https://ui.full.dev",
  },
  {
    title: "21st",
    url: "https://21st.dev",
  },
  {
    title: "Eldora UI",
    url: "https://eldoraui.site",
  },
  {
    title: "ReUI",
    url: "https://reui.io",
  },
  {
    title: "shadcn/ui Directory",
    url: "https://ui.shadcn.com/docs/directory",
  },
  {
    title: "shadcn/ui",
    url: "https://ui.shadcn.com",
  },
];
