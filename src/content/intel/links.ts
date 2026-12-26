export const tags = [
  "Animations",
  "ASCII",
  "AWS",
  "Agents",
  "Blog",
  "CI/CD",
  "Design",
  "Formal Verification",
  "Inspiration",
  "Language",
  "Learn",
  "Observability",
  "Performance",
  "React",
  "Security",
  "SEO",
  "shadcn",
  "Startups",
  "TanStack",
  "Testing",
  "Tool",
  "UI/UX",
  "UI Library",
  "Whiteboard",
] as const satisfies readonly string[];

type SavedLink = {
  title: string;
  url: string;
  tags?: readonly (typeof tags)[number][];
  favorite?: number;
};

export const links: readonly SavedLink[] = [
  {
    title: "VoidZero Performance Playbook",
    url: "https://perf.voidzero.dev/",
    tags: ["Agents", "CI/CD", "Performance", "Testing"],
  },
  {
    title: "Stop Loading Code Your Tests Don't Need (VoidZero)",
    url: "https://perf.voidzero.dev/prompts/vitest-imports",
    tags: ["Agents", "CI/CD", "Performance", "Testing"],
  },
  {
    title: "TanStack Oracles",
    url: "https://tanstack.com/oracles/latest",
    tags: ["Agents", "TanStack", "Testing", "Tool"],
  },
  {
    title: "Prompts for Improving Your Codebase (Theo)",
    url: "https://x.com/theo/status/2136193752117252340",
    tags: ["Agents", "CI/CD", "Performance", "Testing"],
  },
  {
    title: "Blood",
    url: "https://blood-lang.org/",
    tags: ["Formal Verification", "Language", "Performance", "Testing"],
  },
  {
    title: "zerolang",
    url: "https://zerolang.ai/",
    tags: ["Agents", "Formal Verification", "Language"],
  },
  {
    title: "TLA-ts",
    url: "https://www.tla-ts.com/",
    tags: ["Agents", "Formal Verification", "Tool"],
  },
  {
    title: "Prompts for Building Better Interfaces (Emil Kowalski)",
    url: "https://aiforui.dev/prompts",
    tags: ["Animations", "Agents", "Design", "Performance", "UI/UX"],
  },
  {
    title: "assistant-ui",
    url: "https://www.assistant-ui.com/",
    tags: ["Agents", "shadcn", "UI Library"],
  },
  {
    title: "UI SDK",
    url: "https://ui-sdk.dev/",
    tags: ["Agents", "UI/UX", "UI Library"],
    favorite: 3,
  },
  {
    title: "Unhobbling agent harnesses",
    url: "https://claude.dev/blog/unhobbling-agent-harnesses/",
    tags: ["Agents", "Blog"],
  },
  {
    title: "Anthropic courses",
    url: "https://academy.claude.com/",
    tags: ["Learn"],
  },
  {
    title: "Open source security at Astral",
    url: "https://astral.sh/blog/open-source-security-at-astral",
    tags: ["Blog", "CI/CD", "Security"],
  },
  {
    title: "Mitigating supply chain attacks",
    url: "https://pnpm.io/supply-chain-security",
    tags: ["Blog", "Security"],
  },
  {
    title: "How Google handles JavaScript throughout the indexing process",
    url: "https://vercel.com/blog/how-google-handles-javascript-throughout-the-indexing-process",
    tags: ["Blog", "SEO"],
  },
  {
    title: "Announcing Neki",
    url: "https://planetscale.com/blog/announcing-neki",
    tags: ["Blog"],
  },
  {
    title: "Web Interface Guidelines",
    url: "https://vercel.com/design/guidelines",
    tags: ["Learn", "UI/UX"],
  },
  {
    title: "Building real-time apps with AWS AppSync Events' WebSocket publishing",
    url: "https://aws.amazon.com/blogs/mobile/building-real-time-apps-with-aws-appsync-events-websocket-publishing",
    tags: ["AWS", "Blog"],
  },
  {
    title: "Offline caching with AWS Amplify, Tanstack, AppSync and MongoDB Atlas",
    url: "https://aws.amazon.com/blogs/mobile/offline-caching-with-aws-amplify-tanstack-appsync-and-mongodb-atlas",
    tags: ["AWS", "Blog", "TanStack"],
  },
  {
    title: "What is AWS AppSync Events?",
    url: "https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-welcome.html",
    tags: ["AWS"],
  },
  {
    title: "How to animate multiplayer cursors",
    url: "https://liveblocks.io/blog/how-to-animate-multiplayer-cursor",
    tags: ["Blog"],
  },
  {
    title: "Building Bulletproof React Components",
    url: "https://shud.in/thoughts/build-bulletproof-react-components",
    tags: ["React"],
  },
  {
    title: "Deploy TanStack Start serverless on AWS",
    url: "https://johanneskonings.dev/blog/2025-11-30-tanstack-start-aws-serverless",
    tags: ["AWS"],
  },
  {
    title: "Logging Sucks - Your Logs Are Lying To You",
    url: "https://loggingsucks.com",
    tags: ["Observability"],
  },
  {
    title: "Inside a TanStack Router Navigation",
    url: "https://tanstack.com/blog/tanstack-router-navigation-lanes",
    tags: ["TanStack"],
  },
  {
    title: "The Beauty of TanStack Router",
    url: "https://tkdodo.eu/blog/the-beauty-of-tan-stack-router",
    tags: ["TanStack"],
  },
  {
    title: "The Pocket Guide of Essential YC Advice",
    url: "https://ycombinator.com/library/4D-yc-s-essential-startup-advice",
    tags: ["Blog", "Startups"],
  },
  {
    title: "Interface Cheat Sheet",
    url: "https://interfaces.dev/cheat-sheet#accessibility",
    tags: ["UI/UX"],
  },
  {
    title: "AI Skills for Real Engineers (Matt Pocock)",
    url: "https://www.aihero.dev/skills",
    tags: ["Agents"],
    favorite: 2,
  },
  {
    title: "Modern Web Guidance (By Chrome)",
    url: "https://developer.chrome.com/docs/modern-web-guidance",
    tags: ["Agents", "UI/UX"],
  },
  {
    title: "Taste Skill",
    url: "https://www.tasteskill.dev/",
    tags: ["Agents", "Design", "UI/UX"],
  },
  {
    title: "Impeccable Skills",
    url: "https://impeccable.style/",
    tags: ["Agents", "Design"],
  },
  {
    title: "AI Skills for Building Better Interfaces (Emil Kowalski)",
    url: "https://aiforui.dev/skills",
    tags: ["Animations", "Agents", "Design", "UI/UX"],
    favorite: 1,
  },
  {
    title: "Supahero",
    url: "https://supahero.io/",
    tags: ["Inspiration"],
  },
  {
    title: "Pryzm",
    url: "https://pryzm.design/",
    tags: ["Inspiration"],
  },
  {
    title: "Originkit",
    url: "https://www.originkit.dev/",
    tags: ["Inspiration"],
  },
  {
    title: "Ditther",
    url: "https://www.ditther.com/",
    tags: ["Design", "Tool"],
  },
  {
    title: "Excalidraw",
    url: "https://excalidraw.com/",
    tags: ["Design", "Tool", "Whiteboard"],
  },
  {
    title: "tldraw",
    url: "https://www.tldraw.com/",
    tags: ["Design", "Tool", "Whiteboard"],
  },
  {
    title: "Offline tldraw",
    url: "https://offline.tldraw.com/",
    tags: ["Design", "Tool"],
  },
  {
    title: "TanStack AI Conversation Mocking",
    url: "https://ui.shadcn.com/docs/helpers/tanstack-ai",
    tags: ["React", "shadcn"],
  },
  {
    title: "TanStack AI Voice Recorder",
    url: "https://x.com/tan_stack/status/2074167056480473560",
    tags: ["Agents", "TanStack"],
  },
  {
    title: "ASCII PRO Pack for Davinci Resolve",
    url: "https://skapecreates.gumroad.com/l/xwtwmx",
    tags: ["ASCII"],
  },
  {
    title: "Free ASCII Effect for Davinci Resolve",
    url: "https://skapecreates.gumroad.com/l/qouon",
    tags: ["ASCII"],
  },
  {
    title: "Valency Graphics",
    url: "https://valencygraphics.com",
    tags: ["Inspiration"],
  },
  {
    title: "AG-UI",
    url: "https://docs.ag-ui.com",
    tags: ["Agents"],
  },
  {
    title: "json-render",
    url: "https://json-render.dev",
    tags: ["Agents", "UI/UX"],
  },
  {
    title: "The Agent Skills Directory",
    url: "https://skills.sh",
    tags: ["Agents"],
  },
  {
    title: "ui.sh",
    url: "https://ui.sh",
    tags: ["Agents", "Design", "Inspiration", "UI/UX"],
  },
  {
    title: "Midjourney",
    url: "https://midjourney.com",
    tags: ["Agents", "Design"],
  },
  {
    title: "Smooth Blur",
    url: "https://smooth-blur.vercel.app",
  },
  {
    title: "Grainrad",
    url: "https://grainrad.com",
    tags: ["ASCII", "Design", "Tool"],
  },
  {
    title: "pixelCrash",
    url: "https://pixelcrash.xyz",
    tags: ["ASCII", "Design", "Tool"],
  },
  {
    title: "Motion",
    url: "https://motion.dev/",
    tags: ["Animations"],
  },
  {
    title: "Anime.js",
    url: "https://animejs.com/",
    tags: ["Animations"],
  },
  {
    title: "GSAP",
    url: "https://gsap.com/",
    tags: ["Animations"],
  },
  {
    title: "Beautiful UI",
    url: "https://www.beautifului.dev/",
    tags: ["Inspiration", "UI Library"],
  },
  {
    title: "tailark",
    url: "https://tailark.com",
    tags: ["UI Library"],
  },
  {
    title: "React Bits",
    url: "https://reactbits.dev",
    tags: ["React"],
  },
  {
    title: "mapcn",
    url: "https://mapcn.dev",
    tags: ["shadcn", "UI Library"],
  },
  {
    title: "21st",
    url: "https://21st.dev",
    tags: ["Inspiration"],
  },
  {
    title: "Eldora UI",
    url: "https://eldoraui.site",
    tags: ["UI Library", "React"],
  },
  {
    title: "ReUI",
    url: "https://reui.io",
    tags: ["shadcn", "UI Library"],
    favorite: 5,
  },
  {
    title: "shadcn/ui Directory",
    url: "https://ui.shadcn.com/docs/directory",
    tags: ["shadcn", "UI Library"],
  },
  {
    title: "shadcn/ui",
    url: "https://ui.shadcn.com",
    tags: ["shadcn", "UI Library"],
    favorite: 4,
  },
];
