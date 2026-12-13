type SavedTool = {
  name: string;
  use: string;
  logo: `./logos/${string}.svg`;
  ground: string;
  url?: `https://${string}`;
  bleed?: true;
  retired?: true;
};

type SavedSection = {
  name: string;
  tools: readonly SavedTool[];
};

export const stack: readonly SavedSection[] = [
  {
    name: "AI",
    tools: [
      {
        name: "Claude Code",
        use: "Coding Agent",
        logo: "./logos/claude-code.svg",
        ground: "oklch(0.6724 0.1308 38.76)",
        url: "https://claude.com/claude-code",
      },
      {
        name: "GPT",
        use: "AI Models",
        logo: "./logos/gpt.svg",
        ground: "oklch(0 0 0)",
        url: "https://openai.com/",
      },
      {
        name: "Emil Kowalski",
        use: "UI/UX Skills",
        logo: "./logos/emil-kowalski.svg",
        ground: "linear-gradient(to right, oklch(0.8129 0.1148 216.92), oklch(0.7149 0.1347 239.74))",
        url: "https://aiforui.dev/skills",
      },
      {
        name: "Matt Pocock",
        use: "Engineering Skills",
        logo: "./logos/ai-hero.svg",
        ground:
          "linear-gradient(oklch(0.73 0.15 42), transparent 11%), linear-gradient(to top, oklch(0.75 0.18 355), oklch(0.5 0.16 320 / 0.6) 10%, transparent 24%), linear-gradient(to right, oklch(0.57 0.2 27), transparent 11%, transparent 89%, oklch(0.57 0.2 27)), radial-gradient(oklch(0.62 0.14 40), transparent 14%), repeating-conic-gradient(transparent 0deg 12deg, oklch(0.22 0.06 350) 34deg 56deg, transparent 78deg 90deg), radial-gradient(transparent 36%, oklch(0.3 0.12 275 / 0.75) 68%), linear-gradient(oklch(0.5 0.2 262), oklch(0.82 0.14 215) 27%, oklch(0.8 0.11 190) 46%, oklch(0.68 0.16 52) 64%, oklch(0.83 0.14 80) 76%, oklch(0.65 0.15 55) 90%)",
        url: "https://www.aihero.dev/skills",
      },
      {
        name: "vgpu",
        use: "WebGPU Skill",
        logo: "./logos/vgpu.svg",
        ground: "oklch(0 0 0)",
        url: "https://vgpu.sh/docs/get-started",
      },
    ],
  },
  {
    name: "Auth",
    tools: [
      {
        name: "Better Auth",
        use: "Self-Hosted",
        logo: "./logos/better-auth.svg",
        ground: "oklch(0 0 0)",
        url: "https://www.better-auth.com/",
      },
      {
        name: "Lucia",
        use: "Self-Hosted",
        logo: "./logos/lucia.svg",
        ground: "linear-gradient(to top right, oklch(0.5885 0.2361 285.60), oklch(0.7140 0.1501 257.83))",
        url: "https://lucia-auth.com/",
        retired: true,
      },
      {
        name: "Clerk",
        use: "Managed",
        logo: "./logos/clerk.svg",
        ground: "oklch(0.5573 0.2543 283.67)",
        url: "https://clerk.com/",
        retired: true,
      },
    ],
  },
  {
    name: "Creative",
    tools: [
      {
        name: "Figma",
        use: "Moodboarding & Layout",
        logo: "./logos/figma.svg",
        ground:
          "linear-gradient(135deg, oklch(0.6520 0.2340 26.69), oklch(0.7140 0.1863 41.33), oklch(0.5913 0.2445 291.73), oklch(0.7346 0.1589 236.36), oklch(0.7417 0.1823 152.99))",
        url: "https://www.figma.com/",
      },
      {
        name: "Excalidraw",
        use: "Moodboarding & Layout",
        logo: "./logos/excalidraw.svg",
        ground: "oklch(0.57 0.1752 280.83)",
        url: "https://excalidraw.com/",
      },
      {
        name: "PureRef",
        use: "Moodboarding",
        logo: "./logos/pureref.svg",
        ground: "oklch(0.24 0 0)",
        url: "https://www.pureref.com/",
      },
      {
        name: "Adobe Photoshop",
        use: "Graphic Design",
        logo: "./logos/adobe-photoshop.svg",
        ground: "oklch(0.2294 0.0572 248.41)",
        url: "https://www.adobe.com/products/photoshop.html",
        retired: true,
      },
      {
        name: "Adobe Illustrator",
        use: "Vector Graphics",
        logo: "./logos/adobe-illustrator.svg",
        ground: "oklch(0.2 0.0827 29.23)",
        url: "https://www.adobe.com/products/illustrator.html",
      },
      {
        name: "Affinity",
        use: "Vector Graphics",
        logo: "./logos/affinity.svg",
        ground: "oklch(0.8830 0.1736 134.20)",
        url: "https://www.affinity.studio/",
      },
      {
        name: "GIMP",
        use: "Graphic Design",
        logo: "./logos/gimp.svg",
        ground: "oklch(0.6069 0.0241 69.58)",
        url: "https://www.gimp.org/",
      },
      {
        name: "Inkscape",
        use: "Vector Graphics",
        logo: "./logos/inkscape.svg",
        ground:
          "conic-gradient(from 90deg at 50% -2rem, oklch(0.5 0.0079 286.11) 0deg, oklch(0.08 0.0325 276.31) 90deg, oklch(0.52 0.0389 272.26) 180deg)",
        url: "https://inkscape.org/",
      },
      {
        name: "DaVinci Resolve",
        use: "Video Editing",
        logo: "./logos/davinci-resolve.svg",
        ground:
          "conic-gradient(oklch(0.7188 0.1531 235.71), oklch(0.6037 0.0869 256.72) 45deg, oklch(0.5785 0.1320 4.51) 90deg, oklch(0.6298 0.1900 29.73) 135deg, oklch(0.7055 0.1357 67.86) 180deg, oklch(0.8314 0.1741 112.17) 225deg, oklch(0.8015 0.1654 134.54) 270deg, oklch(0.7480 0.1155 180.71) 315deg, oklch(0.7188 0.1531 235.71))",
        url: "https://www.blackmagicdesign.com/products/davinciresolve/",
      },
      {
        name: "Blender",
        use: "3D Modeling",
        logo: "./logos/blender.svg",
        ground: "oklch(0.6960 0.1662 56.64)",
        url: "https://www.blender.org/",
      },
      {
        name: "Image Color Picker",
        use: "Color Utility",
        logo: "./logos/image-color-picker.svg",
        ground: "oklch(0.5686 0.229174 22.2279)",
        url: "https://imagecolorpicker.com/",
      },
      {
        name: "OKLCH Color Picker & Converter",
        use: "Color Utility",
        logo: "./logos/oklch-color-picker-converter.svg",
        ground: "linear-gradient(45deg, oklch(0.7 0.21 304.5), oklch(0.7 0.21 0), oklch(0.7 0.21 49.1))",
        url: "https://oklch.com/",
      },
    ],
  },
  {
    name: "Database",
    tools: [
      {
        name: "PostgreSQL",
        use: "Relational Database",
        logo: "./logos/postgresql.svg",
        ground: "oklch(0.5 0.0875 245.25)",
        url: "https://www.postgresql.org/",
      },
      {
        name: "Redis",
        use: "Sessions & Rate Limiting",
        logo: "./logos/redis.svg",
        ground: "oklch(0.66 0.2246 28.55)",
        url: "https://redis.io/",
      },
      {
        name: "Neon",
        use: "Serverless Postgres",
        logo: "./logos/neon.svg",
        ground: "oklch(0.7782 0.1551 163.07)",
        url: "https://neon.tech/",
      },
      {
        name: "Convex",
        use: "Realtime Backend",
        logo: "./logos/convex.svg",
        ground:
          "conic-gradient(oklch(0.6194 0.2216 27.69) 0%, oklch(0.6194 0.2216 27.69) 33%, oklch(0.7996 0.1603 79.95) 33%, oklch(0.7996 0.1603 79.95) 66%, oklch(0.4588 0.1633 338.34) 66%, oklch(0.4588 0.1633 338.34) 100%)",
        url: "https://convex.dev/",
      },
      {
        name: "Drizzle ORM",
        use: "ORM",
        logo: "./logos/drizzle-orm.svg",
        ground: "oklch(0.91 0.197 124.63)",
        url: "https://orm.drizzle.team/",
      },
      {
        name: "TanStack DB",
        use: "Reactive Client Store",
        logo: "./logos/tanstack-db.svg",
        ground: "oklch(0.5905 0.1830 36.86)",
        url: "https://tanstack.com/db/latest",
      },
      {
        name: "Dexie.js",
        use: "IndexedDB Wrapper",
        logo: "./logos/dexie-js.svg",
        ground: "oklch(0.25 0 0)",
        url: "https://dexie.org/",
        retired: true,
      },
      {
        name: "Google Sheets",
        use: "Read-Only Storage",
        logo: "./logos/google-sheets.svg",
        ground: "linear-gradient(to right, oklch(0.6970 0.1832 151.43) 40%, oklch(0.8047 0.1106 239.34))",
        url: "https://www.google.com/sheets/about/",
        retired: true,
      },
    ],
  },
  {
    name: "Editors",
    tools: [
      {
        name: "Cursor",
        use: "AI Code Editor",
        logo: "./logos/cursor.svg",
        ground: "oklch(0.1821 0.0139 94.03)",
        url: "https://www.cursor.com/",
      },
      {
        name: "Kiro",
        use: "AI Code Editor",
        logo: "./logos/kiro.svg",
        ground: "oklch(0.5897 0.2545 295.76)",
        url: "https://kiro.dev/",
        retired: true,
      },
      {
        name: "Visual Studio Code",
        use: "Code Editor",
        logo: "./logos/visual-studio-code.svg",
        ground: "oklch(0.57 0.170273 251.9613)",
        url: "https://code.visualstudio.com/",
        retired: true,
      },
      {
        name: "Phoenix Code",
        use: "Code Editor",
        logo: "./logos/phoenix-code.svg",
        ground: "linear-gradient(oklch(0.73 0.1779 55.91), oklch(0.61 0.2381 30.92))",
        url: "https://phcode.dev/",
        retired: true,
      },
      {
        name: "Brackets",
        use: "Code Editor",
        logo: "./logos/brackets.svg",
        ground: "linear-gradient(oklch(0.6985 0.1327 232.37), oklch(0.5361 0.1441 248.21))",
        url: "https://brackets.io/",
        retired: true,
      },
    ],
  },
  {
    name: "Frameworks",
    tools: [
      {
        name: "React",
        use: "Frontend Framework",
        logo: "./logos/react.svg",
        ground: "oklch(0.5545 0.1069 228.40)",
        url: "https://react.dev/",
      },
      {
        name: "TanStack Start",
        use: "Full-Stack",
        logo: "./logos/tanstack-start.svg",
        ground: "oklch(0.6658 0.1788 144.94)",
        url: "https://tanstack.com/start/latest",
      },
      {
        name: "Vite + TanStack Router",
        use: "Single-Page Apps",
        logo: "./logos/vite-tanstack-router.svg",
        ground: "linear-gradient(135deg, oklch(0.5681 0.2644 293.40) 50%, oklch(0.7649 0.1392 236.30))",
        url: "https://vite.dev/",
      },
      {
        name: "Astro",
        use: "Static Sites",
        logo: "./logos/astro.svg",
        ground: "linear-gradient(to top right, oklch(0.5805 0.2015 26.18), oklch(0.7036 0.2857 324.51))",
        url: "https://astro.build/",
      },
      {
        name: "Next.js",
        use: "Full-Stack",
        logo: "./logos/next-js.svg",
        bleed: true,
        ground: "oklch(0 0 0)",
        url: "https://nextjs.org/",
        retired: true,
      },
    ],
  },
  {
    name: "Hosting",
    tools: [
      {
        name: "Cloudflare Workers",
        use: "Web Hosting",
        logo: "./logos/cloudflare-workers.svg",
        ground: "linear-gradient(oklch(0.82 0.1489 76.83), oklch(0.72 0.1624 52.09))",
        url: "https://workers.cloudflare.com/",
      },
      {
        name: "R2",
        use: "File Storage",
        logo: "./logos/r2.svg",
        ground: "linear-gradient(oklch(0.82 0.1489 76.83), oklch(0.72 0.1624 52.09))",
        url: "https://www.cloudflare.com/products/r2/",
      },
      {
        name: "Cloudflare Pages",
        use: "Static Hosting",
        logo: "./logos/cloudflare-pages.svg",
        ground: "linear-gradient(oklch(0.82 0.1489 76.83), oklch(0.72 0.1624 52.09))",
        url: "https://pages.cloudflare.com/",
        retired: true,
      },
      {
        name: "UploadThing",
        use: "File Storage",
        logo: "./logos/uploadthing.svg",
        ground: "oklch(0.5054 0.1905 27.52)",
        url: "https://uploadthing.com/",
        retired: true,
      },
      {
        name: "Netlify",
        use: "Full-Stack Hosting",
        logo: "./logos/netlify.svg",
        ground: "linear-gradient(oklch(0.72 0.1232 192.75), oklch(0.36 0.0618 193.18))",
        url: "https://www.netlify.com/",
        retired: true,
      },
      {
        name: "Vercel",
        use: "Full-Stack Hosting",
        logo: "./logos/vercel.svg",
        ground: "oklch(0 0 0)",
        url: "https://vercel.com/",
        retired: true,
      },
    ],
  },
  {
    name: "Languages",
    tools: [
      {
        name: "HTML",
        use: "Markup",
        logo: "./logos/html5.svg",
        ground: "linear-gradient(to right, oklch(0.63 0.1913 35.71) 50%, oklch(0.67 0.184 41.09) 50%)",
      },
      {
        name: "CSS",
        use: "Styling",
        logo: "./logos/css3.svg",
        ground: "oklch(0.44 0.1603 303.37)",
      },
      {
        name: "JavaScript",
        use: "Scripting",
        logo: "./logos/javascript-es6.svg",
        ground: "oklch(0.8959 0.1823 101.22)",
      },
      {
        name: "TypeScript",
        use: "Typed JavaScript",
        logo: "./logos/typescript.svg",
        ground: "oklch(0.57 0.1399 253.3)",
        url: "https://www.typescriptlang.org/",
      },
    ],
  },
  {
    name: "Libraries",
    tools: [
      {
        name: "Zustand",
        use: "State Management",
        logo: "./logos/zustand.svg",
        ground: "oklch(0.3679 0.0131 67.4)",
        url: "https://zustand-demo.pmnd.rs/",
      },
      {
        name: "TanStack Query",
        use: "Async State Management",
        logo: "./logos/tanstack-query.svg",
        ground: "oklch(0.5905 0.1830 36.86)",
        url: "https://tanstack.com/query/latest/",
      },
      {
        name: "Zod",
        use: "Validation",
        logo: "./logos/zod.svg",
        ground: "linear-gradient(to top, oklch(0.5823 0.2275 265.82), oklch(0.7128 0.1572 248.39))",
        url: "https://zod.dev/",
      },
      {
        name: "Varlock",
        use: "Environment Variables",
        logo: "./logos/varlock.svg",
        ground: "radial-gradient(circle at center, oklch(0.7 0.21 45), oklch(0.58 0.23 30) 45%, oklch(0.3 0.12 28))",
        url: "https://varlock.dev/",
      },
      {
        name: "T3 Env",
        use: "Environment Variables",
        logo: "./logos/t3-env.svg",
        ground: "linear-gradient(oklch(0.2795 0.1569 289.93), oklch(0.2072 0.0454 277.9))",
        url: "https://env.t3.gg/",
        retired: true,
      },
    ],
  },
  {
    name: "Misc",
    tools: [
      {
        name: "Resend",
        use: "Email",
        logo: "./logos/resend.svg",
        ground: "oklch(0.12 0.0137 284.11)",
        url: "https://resend.com/",
      },
    ],
  },
  {
    name: "Monitoring",
    tools: [
      {
        name: "Lighthouse",
        use: "Site Audits",
        logo: "./logos/lighthouse.svg",
        ground: "oklch(0.5635 0.2408 260.82)",
        url: "https://chromewebstore.google.com/detail/lighthouse/blipmdconlkpinefehnmjammfjpmpbjk",
      },
      {
        name: "Plausible",
        use: "Analytics",
        logo: "./logos/plausible.svg",
        ground: "linear-gradient(135deg, oklch(0.72 0.1327 276.82), oklch(0.48 0.2295 278.48))",
        url: "https://plausible.io/",
        retired: true,
      },
      {
        name: "Sentry",
        use: "Error Tracking",
        logo: "./logos/sentry.svg",
        ground: "linear-gradient(135deg, oklch(0.39 0.1556 293.06), oklch(0.55 0.2085 322.43))",
        url: "https://sentry.io/",
        retired: true,
      },
      {
        name: "React Scan",
        use: "Render Performance",
        logo: "./logos/react-scan.svg",
        ground: "oklch(0.6 0.1849 285.85)",
        url: "https://react-scan.com/",
        retired: true,
      },
      {
        name: "PostHog",
        use: "Analytics",
        logo: "./logos/posthog.svg",
        ground:
          "linear-gradient(to right, oklch(0.52 0.2678 265.34) 0% 25%, oklch(0.65 0.2135 37.99) 25% 50%, oklch(0.83 0.1607 83.7) 50% 75%, oklch(0 0 0) 75% 100%)",
        url: "https://www.posthog.com/",
        retired: true,
      },
    ],
  },
  {
    name: "Tooling",
    tools: [
      {
        name: "Node.js",
        use: "JavaScript Runtime",
        logo: "./logos/node-js.svg",
        ground: "oklch(0.6425 0.1333 139.43)",
        url: "https://nodejs.org/",
      },
      {
        name: "pnpm",
        use: "Package Manager",
        logo: "./logos/pnpm.svg",
        ground: "linear-gradient(oklch(0.8002 0.167375 77.0488) 50%, oklch(0.4239 0 0) 50%)",
        url: "https://pnpm.io/",
      },
      {
        name: "Prettier",
        use: "Formatting",
        logo: "./logos/prettier.svg",
        ground:
          "linear-gradient(oklch(0.711 0.0882 196.3) 25%, oklch(0.8226 0.1501 80.4) 25%, oklch(0.8226 0.1501 80.4) 50%, oklch(0.6616 0.1741 23.11) 50%, oklch(0.6616 0.1741 23.11) 75%, oklch(0.6938 0.1053 326.64) 75%)",
        url: "https://prettier.io/",
        retired: true,
      },
      {
        name: "Oxfmt",
        use: "Formatting",
        logo: "./logos/oxfmt.svg",
        ground:
          "radial-gradient(circle at 40% 115%, oklch(0.5517 0.2475 263.18), transparent 55%), linear-gradient(to right, oklch(0.7 0.16 245), oklch(0.8753 0.1424 192.64) 50%, oklch(0.8764 0.2276 152.52))",
        url: "https://oxc.rs/docs/guide/usage/formatter",
      },
      {
        name: "ESLint",
        use: "Linting",
        logo: "./logos/eslint.svg",
        ground: "oklch(0.4479 0.2107 281.59)",
        url: "https://eslint.org/",
      },
      {
        name: "Oxlint",
        use: "Linting",
        logo: "./logos/oxlint.svg",
        ground:
          "radial-gradient(circle at 40% 115%, oklch(0.5517 0.2475 263.18), transparent 55%), linear-gradient(to right, oklch(0.7 0.16 245), oklch(0.8753 0.1424 192.64) 50%, oklch(0.8764 0.2276 152.52))",
        url: "https://oxc.rs/docs/guide/usage/linter",
      },
      {
        name: "Husky",
        use: "Git Hooks",
        logo: "./logos/husky.svg",
        ground: "oklch(0.4321 0.0618 43.73)",
        url: "https://typicode.github.io/husky/",
      },
      {
        name: "lint-staged",
        use: "Staged File Checks",
        logo: "./logos/lint-staged.svg",
        ground: "oklch(0.5825 0.2105 30.13)",
        url: "https://github.com/lint-staged/lint-staged",
      },
      {
        name: "Vitest",
        use: "Testing",
        logo: "./logos/vitest.svg",
        ground:
          "radial-gradient(circle at 0% 25%, oklch(0.8873 0.2680 136.91), transparent 40%), radial-gradient(circle at 100% 55%, oklch(0.8873 0.2680 136.91), transparent 40%), radial-gradient(circle at 65% 0%, oklch(0.7633 0.1311 191.01), transparent 45%), linear-gradient(to top right, oklch(0.7633 0.1311 191.01), oklch(0.8775 0.2284 151.33) 45%)",
        url: "https://vitest.dev/",
      },
      {
        name: "Playwright",
        use: "Browser Testing",
        logo: "./logos/playwright.svg",
        ground: "linear-gradient(105deg, oklch(0.6377 0.1755 27.62) 42%, oklch(0.6557 0.1939 143.44) 42%)",
        url: "https://playwright.dev/",
      },
      {
        name: "CodeRabbit",
        use: "Code Review",
        logo: "./logos/coderabbit.svg",
        ground: "oklch(0.6783 0.2153 38.76)",
        url: "https://coderabbit.ai/",
      },
      {
        name: "Git",
        use: "Version Control",
        logo: "./logos/git.svg",
        ground: "oklch(0.6290 0.2179 29.23)",
        url: "https://git-scm.com/",
      },
      {
        name: "GitHub",
        use: "Code Hosting",
        logo: "./logos/github.svg",
        ground: "oklch(0.55 0.1474 146.26)",
        url: "https://github.com/",
      },
      {
        name: "GitHub Actions",
        use: "CI/CD",
        logo: "./logos/github-actions.svg",
        ground: "oklch(0.55 0.1474 146.26)",
        url: "https://github.com/features/actions",
      },
    ],
  },
  {
    name: "UI",
    tools: [
      {
        name: "shadcn/ui",
        use: "React Components",
        logo: "./logos/shadcn-ui.svg",
        ground: "oklch(0 0 0)",
        url: "https://ui.shadcn.com/",
      },
      {
        name: "Tailwind CSS",
        use: "Styling",
        logo: "./logos/tailwind-css.svg",
        ground: "oklch(0.7484 0.1551 233.2517)",
        url: "https://tailwindcss.com/",
      },
      {
        name: "Lucide",
        use: "Icons",
        logo: "./logos/lucide.svg",
        ground: "oklch(0.69 0.1776 22.95)",
        url: "https://lucide.dev/",
      },
      {
        name: "Heroicons",
        use: "Icons",
        logo: "./logos/heroicons.svg",
        ground: "oklch(0.61 0.2189 292.72)",
        url: "https://heroicons.com/",
      },
      {
        name: "svgl",
        use: "Brand Logos",
        logo: "./logos/svgl.svg",
        ground: "radial-gradient(circle at top, oklch(0.38 0 0), oklch(0.25 0 0))",
        url: "https://svgl.app/",
      },
      {
        name: "Phosphor",
        use: "Icons",
        logo: "./logos/phosphor.svg",
        ground: "oklch(0.8686 0.1697 120.85)",
        url: "https://phosphoricons.com/",
      },
    ],
  },
];
