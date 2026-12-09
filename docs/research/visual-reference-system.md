# Visual reference system and aesthetic catalog

Researched 2026-12-08 against vendor pricing and docs pages, first-party portfolios, GDC Vault, publisher pages and interviews. Each factual claim links its source. Lines marked **Analysis** are design readings for this repo, not sourced facts. Lines marked **Unverified** could not be confirmed. Behance, X/Twitter, gameuidatabase.com and ArtStation Magazine refused automated fetches (403/402), so claims about those pages come from search-engine summaries of them and are marked.

Paths that don't exist yet are written without code formatting so `pnpm lint:docs` doesn't flag them.

## TL;DR

- **Source of truth: the repo.** Keep references in docs/references/ with one JSONL manifest (one record per image per line). Claude Code reads the images with its own Read tool and greps the manifest. It costs nothing, has no rate limit and no lock-in. None of the hosted tools beat it on agent access.
- **Exploration canvas: Figma, which you already have connected.** Write-to-canvas (`use_figma`) needs a Professional, Education, Organization or Enterprise plan and edit access ([write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas)). View and Collab seats get "up to 20 per month" read calls ([rate limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/)). If you're on Starter, use Paper or Penpot as the canvas instead.
- **Paper's MCP is not paid-only.** Free gets 100 MCP tool calls a week; Pro ($16/editor/month yearly, $20 monthly) gets 1M a week ([pricing](https://paper.design/pricing)). 100 a week is a handful of sessions, so in practice heavy use needs Pro.
- **Optional desktop library: Eagle** ($34.95 one-time, [store](https://en.eagle.cool/store)) has an Eagle-published MCP plugin, in beta, with tag and annotation tools ([plugin page](https://community-en.eagle.cool/plugin/mcp-server)). Use it only if the repo folder gets too big to browse by eye.
- **Skip** Pinterest, Cosmos, Milanote and mymind as agent-facing stores. None has an official MCP, and only Pinterest has an official API, which is gated ([access tiers](https://developers.pinterest.com/docs/key-concepts/access-tiers/)).
- **Aesthetics:** the motifs to steal that don't need diagonals are hairline orthogonal grids, spec-sheet tables, registration and crosshair marks, numbered sectors, flat signal colour on near-black, and type-as-structure (NASA, TDR, Hyper Industrial, Destiny, much of AC6). Diagonal-heavy sources are Cyberpunk 2077's clipped corners and slanted tabs, WipEout/TDR racing graphics, and Marathon's tilted decals. Flag those per image in the manifest.
- **"Neo-Industrialism"** has no settled design-history definition. In interiors it means refined exposed-structure industrial ([Homedit](https://www.homedit.com/interior-design/styles/neo-industrial-interior-design/)). In the circle of designers you follow, the closest live usage is Kyle Anthony Miller and Brass Hands' "designing for the new industrial age" (AI, robotics, defense) ([brasshands.com](https://brasshands.com/)). Adobe's "Hyper Industrial" trend is the best-documented visual definition ([Adobe](https://www.adobe.com/express/learn/blog/microtrends-hyper-industrial)).
- **Designers:** the X handles map to Serge at Brass Hands (tdeser), Kyle Anthony Miller (Brass Hands), Mike of Creative Mints (Prague), "Hammermann" (crypto/Web3 UI, real name unverified), Dmitry Kurash (Moscow) and Vladimír Vilimovský (CD Projekt Red Senior UI Artist). For this style, Vilimovský and Brass Hands matter most.

---

## Q1. Reference library and iteration tooling

### Tool facts

| Tool                       | Agent access                                                                                                                                                                                                                                                                                                                       | Cost (as published)                                                                                                                                                                                                                           | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Repo folder + manifest** | Local files: Claude Code's Read tool renders images, Grep searches the manifest                                                                                                                                                                                                                                                    | Free                                                                                                                                                                                                                                          | Already holds 126 files under docs/references/ (marathon/ui, marathon/abstract, derelict-marathon). Versioned with the code that uses it.                                                                                                                                                                                                                                                                                                                                                        |
| **Paper**                  | Official MCP. Local: Paper Desktop installs a CLI, agents run `paper mcp` over stdio. Remote: `https://mcp.paper.design` (early access). Agents can read and write the canvas and build a selected frame as code ([MCP docs](https://paper.design/docs/mcp))                                                                       | Free: 100 MCP calls/week. Pro: $16/editor/mo yearly or $20 monthly, 1M calls/week. Organizations: custom ([pricing](https://paper.design/pricing))                                                                                            | Canvas is HTML/CSS-based, so frame-to-code is close to what this repo writes ([MCP docs](https://paper.design/docs/mcp)). Remote MCP is "metered the same as local" during early access, with long-term pricing still to be announced ([MCP docs](https://paper.design/docs/mcp)).                                                                                                                                                                                                               |
| **Figma + official MCP**   | Remote server `mcp.figma.com/mcp`. Read tools (`get_design_context`, `get_screenshot`, `get_metadata`) and write tools (`use_figma`, `generate_figma_design`, `create_new_file`) ([tools](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts))                                                                   | Read limits: View/Collab seats "up to 20 per month" on any plan. Full/Dev: 200/day (Pro, 10/min), 200/day (Org, 15/min), 600/day (Enterprise, 20/min) ([rate limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/)) | Write-to-canvas needs the remote server, a Professional/Education/Organization/Enterprise plan and edit access ([write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas)). Write tools are exempt from the rate limits ([rate limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/)). The server overview says write is free during beta and will later be usage-based ([overview](https://developers.figma.com/docs/figma-mcp-server/)). |
| **Penpot**                 | Official MCP, now in the main penpot repo. Remote: `https://<your-penpot-domain>/mcp/stream`. Local: `npx @penpot/mcp@stable` plus a plugin. Tools: `execute_code`, `high_level_overview`, `penpot_api_info`, `export_shape`, `import_image` ([Penpot help](https://help.penpot.app/mcp/))                                         | No MCP pricing stated ([Penpot help](https://help.penpot.app/mcp/)). Open source.                                                                                                                                                             | Enabled per account under Integrations. Each browser tab connects separately, and background tabs can be suspended ([Penpot help](https://help.penpot.app/mcp/)). The standalone penpot/penpot-mcp repo was archived 2026-02-03 and merged into penpot/penpot ([Glama listing](https://glama.ai/mcp/servers/penpot/penpot-mcp)).                                                                                                                                                                 |
| **Are.na**                 | REST API v3 with an OpenAPI spec at `https://api.are.na/v3/openapi.json` ([developers](https://www.are.na/developers)). MCP: `aredotna/mcp`, hosted at `https://mcp.are.na/mcp` with OAuth, 30+ tools generated from the spec plus `searchAndConnect` and `channelDigest` ([GitHub](https://github.com/aredotna/mcp))              | Not checked                                                                                                                                                                                                                                   | The MCP repo sits under Are.na's GitHub org and domain but has 23 stars and no releases: early ([GitHub](https://github.com/aredotna/mcp)). Community alternatives: egotisticalengineering/arena-mcp, ertekinno/arena-mcp ([LobeHub](https://lobehub.com/mcp/ertekinno-arena-mcp)).                                                                                                                                                                                                              |
| **Eagle**                  | Local HTTP API on localhost:41595 ([api.eagle.cool](https://api.eagle.cool/)). MCP plugin published under "Eagle App", v0.3.1 (2026-05-19), beta, needs Eagle 4.0 Build 12+. Tools for tags, tag groups, folders, smart folders, and rectangle annotations on images ([plugin](https://community-en.eagle.cool/plugin/mcp-server)) | $34.95 one-time, two devices, free lifetime updates, 30-day trial ([store](https://en.eagle.cool/store))                                                                                                                                      | The plugin page warns AI may make errors and says to back up the library first ([plugin](https://community-en.eagle.cool/plugin/mcp-server)). Community MCPs: tuki0918/eagle-mcp-server, shingo1228/eagle-mcp-server (both Python, MIT) ([Glama](https://glama.ai/mcp/servers/@tuki0918/eagle-mcp-server/tree), [LobeHub](https://lobehub.com/mcp/shingo1228-eagle-mcp-server)).                                                                                                                 |
| **tldraw**                 | Official MCP App, launched 2026-03-03; three tools: create, edit and delete shapes; live in Claude and Cursor ([tldraw blog](https://tldraw.dev/blog/tldraw-mcp-app))                                                                                                                                                              | Not checked                                                                                                                                                                                                                                   | Good for agent-drawn layout sketches. Not a reference library.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Framer**                 | No official MCP found. "Tommy's MCP" is a community plugin and its listing says it is not official ([marketplace](https://www.framer.com/marketplace/plugins/mcp/))                                                                                                                                                                | Not checked                                                                                                                                                                                                                                   | Its output is a Framer site, not this repo's Astro code.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Pinterest**              | API v5. New apps start on Trial: about 1,000 requests/day, created items visible only to the creator. Standard access needs a video demo ([access tiers](https://developers.pinterest.com/docs/key-concepts/access-tiers/))                                                                                                        | API has no fee listed                                                                                                                                                                                                                         | Approval can stall; developers report 401s while "Trial access pending" ([community](https://community.pinterest.biz/t/stuck-in-trial-mode-pins-not-showing-publicly/44410)).                                                                                                                                                                                                                                                                                                                    |
| **Cosmos**                 | No API or MCP mentioned on its site ([cosmos.so](https://www.cosmos.so/))                                                                                                                                                                                                                                                          | "Join Cosmos for free" ([cosmos.so](https://www.cosmos.so/)); paid tiers not verified                                                                                                                                                         | Great for discovery, but the agent can't reach it.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Milanote**               | No official API. One community MCP reads your signed-in Chrome cookies, under a noncommercial licence ([mcpservers.org](https://mcpservers.org/servers/cotletdev/milanote-api-mcp-server))                                                                                                                                         | Pricing page 404'd; unverified                                                                                                                                                                                                                |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **mymind**                 | No public API. A community MCP calls internal endpoints and may break ([GitHub](https://github.com/iamumeransari/mymind-mcp))                                                                                                                                                                                                      | $7.99/mo or $79/yr (Student of Life), $12.99/mo or $129/yr (Mastermind) ([pricing](https://access.mymind.com/pricing))                                                                                                                        | AI auto-tagging is its strength, but the agent can't reach it.                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### Criteria table

Scores: ●●● strong, ●● usable, ● weak, ○ none. **Analysis**, based on the facts above.

| Tool                         | Agent access                      | Cost                   | Tagging/search                  | Annotation                              | Ref → component exploration                  | Export / ownership             |
| ---------------------------- | --------------------------------- | ---------------------- | ------------------------------- | --------------------------------------- | -------------------------------------------- | ------------------------------ |
| Repo folder + JSONL manifest | ●●● (native files, grep)          | ●●● free               | ●● (manual tags, grep)          | ●● (notes fields; no pins on the image) | ● (agent builds straight to /proto pages)    | ●●● plain files in git         |
| Paper                        | ●●● official MCP, read/write      | ●● (free tier is thin) | ●                               | ●●                                      | ●●● HTML/CSS canvas close to the target code | ●●                             |
| Figma + MCP                  | ●●● read; write needs a paid plan | ●/●●● depends on seat  | ●●                              | ●●● comments                            | ●●●                                          | ●● proprietary file            |
| Penpot                       | ●● official MCP, tab-bound        | ●●●                    | ●●                              | ●●                                      | ●●                                           | ●●● open source, self-hostable |
| Eagle                        | ●● beta MCP + local API           | ●●● one-time           | ●●● tags, smart folders, colour | ●●● rectangle annotations               | ○                                            | ●●● local folder of files      |
| Are.na                       | ●● early MCP + full API           | ●●                     | ●● channels                     | ●                                       | ○                                            | ●● API export                  |
| tldraw                       | ●● official MCP (draw only)       | ●●●                    | ○                               | ●●                                      | ●● sketching                                 | ●●                             |
| Pinterest                    | ● gated API                       | ●●●                    | ●●                              | ○                                       | ○                                            | ●                              |
| Cosmos / Milanote / mymind   | ○–● community or none             | ●●                     | ●●(mymind AI)                   | ●                                       | ○                                            | ●                              |
| Framer                       | ● community MCP                   | ●●                     | ○                               | ●                                       | ●● but in Framer's stack                     | ●                              |

### Recommendation for this repo

A hybrid with the repo as the source of truth:

1. **Library: docs/references/ plus one manifest.** Every image the agent should know about gets one line in docs/references/refs.jsonl. One record per line means a single grep hit returns the whole record, with no YAML parsing and no multi-line context. Images stay where they are; the manifest points at them.
2. **Ingest from anywhere.** Collect on Cosmos, Pinterest or Are.na if that is where you browse, but download the keepers into the repo and write their manifest line. The hosted boards are inboxes, not the library.
3. **Exploration: Figma first, because it's connected.** Ask the agent to pull 3–5 refs by tag, lay them on a FigJam or Design board beside a fresh frame, and sketch variants with `use_figma`. Check your seat first: on a View/Collab seat you only get 20 read calls a month and can't write outside drafts. If that's your seat, use Paper Free for light sessions or Pro for heavy ones; its HTML/CSS canvas is the closest to what you ship.
4. **Build: /proto routes in the repo.** src/pages/proto/ already exists. Variants built there with ui-sdk and hand-written CSS are the real exploration, and each proto can list the ref ids it drew from.
5. **Add Eagle only if browsing by eye breaks down** (several hundred images). Its folder is plain files, so it can sit alongside the repo. Keep the JSONL as the record the agent trusts.

#### Folder layout

```
docs/references/
  refs.jsonl                 one record per image; the agent's index
  README.md                  tag vocabulary + how to add a ref (short)
  marathon/ui/…              existing, keep
  marathon/abstract/…        existing, keep
  derelict-marathon/…        existing, keep
  destiny-2/
  armored-core-6/
  lost-planet/
  cyberpunk-2077/
  technical-docs/            NASA manual pages, drawings, spec sheets, TMs
  hyper-industrial/          Brass Hands / hard-tech branding
  designers-republic/
  studio/                    studio and portfolio work (Territory, Ash Thorp…)
```

File names: `<collection>-<nnn>.<ext>` for new files (e.g. destiny-2-004.webp). Leave existing names as they are; the manifest `file` field absorbs any naming.

#### Manifest schema (one JSON object per line)

| Field        | Type                                       | Example                                                                                                      | Why                                           |
| ------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| `id`         | string, unique                             | `"d2-004"`                                                                                                   | Stable handle for protos and ADRs to cite     |
| `file`       | repo-relative path                         | `"docs/references/destiny-2/destiny-2-004.webp"`                                                             | What Read opens                               |
| `source_url` | URL                                        | `"https://interfaceingame.com/games/destiny-2/"`                                                             | Provenance                                    |
| `credit`     | string                                     | `"Bungie"` / `"Vladimír Vilimovský, CDPR"`                                                                   | Attribution                                   |
| `collection` | string                                     | `"destiny-2"`                                                                                                | Matches the folder                            |
| `aesthetic`  | string[]                                   | `["destiny","clean-sci-fi"]`                                                                                 | Coarse family                                 |
| `kind`       | enum                                       | `"hud"`, `"menu"`, `"inventory"`, `"map"`, `"loading"`, `"doc-page"`, `"logo"`, `"poster"`, `"motion-still"` | What the screen is                            |
| `motifs`     | string[]                                   | `["hairline-grid","crosshair","sector-code","spec-table","tier-color"]`                                      | Controlled vocabulary in README.md            |
| `diagonal`   | `"none"`, `"accent"`, `"heavy"`            | `"none"`                                                                                                     | Grep `"diagonal":"none"` while slants are out |
| `palette`    | hex[]                                      | `["#0b0b0c","#cd2529"]`                                                                                      | Colour search                                 |
| `type`       | string[]                                   | `["Orbitron","mono"]`                                                                                        | Only when known; mark `"?"` if guessed        |
| `steal`      | string, one sentence                       | `"Rarity colour only on a 2px top rule, never fills"`                                                        | The point of the ref                          |
| `avoid`      | string, one sentence                       | `"Stacked 5-weight type in one label"`                                                                       | The trap in it                                |
| `maps_to`    | string[]                                   | `["ProgressLink","ScrollArea","proto/discipline-switch"]`                                                    | Which repo component it informs               |
| `status`     | `"inbox"`, `"keep"`, `"used"`, `"retired"` | `"keep"`                                                                                                     | Lets the agent skip noise                     |
| `added`      | ISO date                                   | `"2026-12-08"`                                                                                               |                                               |

Example line:

```json
{
  "id": "nasa-012",
  "file": "docs/references/technical-docs/nasa-012.webp",
  "source_url": "https://www.nasa.gov/wp-content/uploads/2015/01/nasa_graphics_manual_nhb_1430-2_jan_1976.pdf",
  "credit": "NASA / Danne & Blackburn",
  "collection": "technical-docs",
  "aesthetic": ["nasa-1975", "swiss"],
  "kind": "doc-page",
  "motifs": ["grid-diagram", "margin-notes", "single-red-accent"],
  "diagonal": "none",
  "palette": ["#ffffff", "#000000", "#e03c31"],
  "type": ["Helvetica?"],
  "steal": "Page grid drawn as visible hairlines with measurements in the margin",
  "avoid": "Literal NASA red worm",
  "maps_to": ["Header"],
  "status": "keep",
  "added": "2026-12-08"
}
```

Agent queries this supports: `grep '"diagonal":"none"' refs.jsonl | grep '"kind":"inventory"'`, `grep '"maps_to":\[[^]]*ProgressLink'`, `grep -c '"status":"keep"'`.

---

## Q2. Aesthetic catalog

Each entry: sources, then **Analysis** of transferable principles, then a diagonal flag.

### 1) Destiny 2 (Bungie)

**Sources**

- GDC 2016, "Tenacious Design and The Interface of Destiny", David Candland, Bungie UI design lead ([GDC Vault](https://gdcvault.com/play/1023107/Tenacious-Design-and-The-Interface)). It covers Destiny 1 (prototype menus, how "sticky" elements should feel under the cursor) ([Kotaku](https://kotaku.com/watch-the-evolution-of-destiny-s-user-interface-1782289001)). No Destiny 2-specific UI talk was found.
- The Art of Destiny, Volume 2 (Insight Editions, US, ISBN 9781683831112) ([Simon & Schuster](https://www.simonandschuster.com/books/The-Art-of-Destiny-Volume-2/Bungie/9781683831112)); Titan Books UK edition, 216 pp. ([Readings](https://readings.com.au/product/9781785657351/the-the-art-of-destiny-volume-2--bungie--2017--9781785657351)).
- Interface In Game: 24+ screens across 15 categories, including inventory, map, skill tree, loading and settings ([interfaceingame](https://interfaceingame.com/games/destiny-2/)).

**Analysis**

- Typography: one restrained grotesk family with tracked caps for labels; hierarchy comes from size and opacity, not many faces.
- Grid: square item tiles on a strict grid; a big left rail with a dense right detail panel.
- Colour: neutral greys with rarity colour carried by tile fills and header bars (Destiny's rarity system is the obvious parent of your tier colours).
- Framing: thin rules, generous negative space, very few borders.
- Motion: short slides and fades. Cursor "stickiness" is a pattern for pointer-heavy grids ([Kotaku](https://kotaku.com/watch-the-evolution-of-destiny-s-user-interface-1782289001)).
- Data density: low on the overview, high in the inspect panel. Progressive disclosure.
- **Diagonal: mostly none.** Some diamond/rotated-square iconography; avoid those icons and the rest is orthogonal.

### 2) Armored Core VI: Fires of Rubicon (FromSoftware, 2023)

**Sources**

- Armored Core VI Fires of Rubicon Official Art Works (Kadokawa, 2024-08-23, 384 pp., A4): mechs, transformation mechanisms, Rubicon 3 image boards ([Siliconera](https://www.siliconera.com/armored-core-6-official-art-book-will-appear-in-august-2024/), [Famitsu](https://www.famitsu.com/article/202408/15138)). Whether it includes UI art is unverified.
- HUD breakdowns: weapon capacity per slot, speed and altitude, AP, repair kits, stagger gauge, compass, boost gauge ([Samurai Gamers](https://samurai-gamers.com/armored-core-6-fires-of-rubicon/battle-screen-ui-guide), [Ludo.guide](https://www.ludo.guide/guide/armored-core-vi-fires-of-rubicon/getting-started/understanding-the-ui)).
- Critique: reviewers split between praising its clear information plus audio danger cues and calling its fonts unreadable (per a search summary of reviews including [NPR](https://www.npr.org/2023/08/23/1195396442/armored-core-6-fires-of-rubicon-review); which review made which point is **unverified**).
- No interfaceingame.com entry exists at the expected URL (404); gameuidatabase.com refused the fetch, so its coverage is unverified.

**Analysis**

- Typography: small, wide, all-caps sans with numeric readouts as the hero. The legibility complaints are the warning: keep body text at real sizes.
- Grid: garage/assembly screens are spreadsheet-like part lists with a stat-diff column. That is directly useful for a dossier/compare view.
- Colour: desaturated field with one hot accent for warnings.
- Framing: thin brackets around readouts, centre reticle, edge gauges.
- Motion: snappy, mechanical; numbers tick.
- Data density: very high, but grouped into labelled blocks.
- **Diagonal: accent.** Mostly orthogonal panels; some angled gauge ends. The stat-compare tables need none.

### 3) Lost Planet (Capcom, 2006–2013)

**Sources** (thin: no UI-specific source found)

- Art director Takahiro Kawano on Lost Planet: "a world of white and blue, high contrast between light and shadow, scenery fading into white from the thick fog" ([Siliconera, 2006-12-06](https://www.siliconera.com/how-to-create-a-frozen-world-on-the-360-the-art-director-from-lost-planet-speaks/)).
- The 2007 Japan-only art book covers characters, Vital Suits and creatures, not UI ([Video Game Library](https://www.thevideogamelibrary.org/book/lost-planet-extreme-condition-art-book)).
- HUD captions: life bar, T-ENG energy gauge, mini-map with enemy indicators ([Trusted Reviews](https://www.trustedreviews.com/reviews/lost-planet-extreme-condition)).
- Lost Planet 3 art direction portfolio, which oversaw a team including UI artists ([ArtStation](https://dcabdesign.artstation.com/projects/290RyA)).
- **Unverified:** no named UI/HUD designer for the series.

**Analysis**

- The transferable idea is the resource gauge as the core status object (T-ENG), and a high-key white/blue palette as the inverse of your near-black. Treat it as an alternate "cold" theme study, not a component source.
- **Diagonal: unknown**; capture screenshots and flag per image.

### 4) Technical and aerospace documents

**Sources**

- NASA Graphics Standards Manual, NHB 1430.2, January 1976, hosted by NASA as a PDF ([NASA PDF](https://www.nasa.gov/wp-content/uploads/2015/01/nasa_graphics_manual_nhb_1430-2_jan_1976.pdf)). The logotype was designed by Richard Danne and Bruce Blackburn under the NEA's Federal Graphics Improvement Program, adopted in 1975, retired 1992-05-22, and reinstated 2020-04-03 ([Wikipedia: NASA insignia](https://en.wikipedia.org/wiki/NASA_insignia)). The 2015 Kickstarter reissue by Jesse Reed and Hamish Smyth (Standards Manual) raised nearly $1M ([same](https://en.wikipedia.org/wiki/NASA_insignia)).
- Engineering drawings: MIL-STD-100G (1997) was cancelled in 2001 and superseded by ASME Y14.100, Y14.24, Y14.35M and Y14.34M ([Document Center](https://www.document-center.com/standards/show/MIL-STD-100)). MIL-STD-100D scan ([ibiblio](https://ibiblio.org/apollo/Documents/assist.dla.mil/MIL_STD_100D.pdf)).
- US Navy Blueprint Reading and Sketching (1994), a free manual on title blocks, line types and views ([archive.org](https://archive.org/download/MManuals/UsNavyBlueprintReadingSketching1994.pdf)).
- **Unverified:** MIL-STD-38784 (technical manual format) and the ASME Y14 title-block standard. Searches returned nothing primary.

**Analysis**

- Typography: one neutral sans, few sizes, numerals everywhere. Labels sit in boxes, not floating.
- Grid: the visible grid is the ornament. Title blocks, revision tables, zone letters and numbers on the border (A–H, 1–8) map neatly onto your sector codes.
- Colour: black on paper with one signal colour. That inverts cleanly to your red on near-black.
- Framing: border with zone ticks, title block bottom right, registration and centre marks. Your crosshair marks are already this.
- Motion: none in the source; borrow "plotting" (lines drawing in) sparingly.
- Data density: high and tabular, with notes keyed by number.
- **Diagonal: none,** apart from section hatching and leader lines. This is the safest well to draw from while slants are out.

### 5) Neo-Industrialism

**What the term means**

- No design-history source defines "Neo-Industrialism". The phrase is used in three loose senses:
  1. **Interiors:** refined industrial with exposed structure, steel and concrete, cleaner lines ([Homedit](https://www.homedit.com/interior-design/styles/neo-industrial-interior-design/), [Adorno](https://adorno.design/editorial/neo-industrial-design-pushing-boundaries/)). This is the most common search result for the term.
  2. **Economics:** "neoindustrialization", a revival of state-led industrial policy ([SPbSTU paper](https://elib.spbstu.ru/dl/2/j18-217.pdf/download?lang=en); context in [IMF](https://www.imf.org/-/media/files/publications/fandd/article/2024/06/juhasz.pdf.md)).
  3. **Hard-tech branding, the sense most likely meant here.** Kyle Anthony Miller's X bio and Brass Hands' site read "An American brand designer, designing for the new industrial age", tagged AI / Robotics / Defense / Industry, with military-ops copy ("Deployed in sector", "Field operation: Active", "Engage Design Ops") ([brasshands.com](https://brasshands.com/), [X via search](https://x.com/kyleanthony)). @tdeser is "Serge of Brass Hands", titled "Design Operations Unit – Brand Designer" (X profile via search summary; **unverified directly**, X refused the fetch). Anduril is the sector's reference brand: minimal black and white, colour only from the products ([Fonts In Use](https://fontsinuse.com/uses/32662/anduril-industries)), with design treated as a company-wide function ([Fast Company](https://www.fastcompany.com/91527326/anduril-redesigning-future-of-warfare)).
- **Best-documented visual definition:** Adobe's "Hyper Industrial" trend (2026-07-29). It borrows from blueprints, floor plans and technical drawings: grids, geometric shapes, measurement marks, arrows, labels, fine lines, bold sans headlines with annotation-like small text, cool palette (navy, charcoal, forest green, grey, white) with one bright accent, modular sections ([Adobe](https://www.adobe.com/express/learn/blog/microtrends-hyper-industrial)).

**Analysis**

- It is technical-documents (section 4) applied to brand. Military-ops copy voice, spec-sheet layout, product photography as the only colour.
- **Diagonal: none to accent.** Anduril's mark is angular ([Brandfetch](https://brandfetch.com/anduril.com)), but layouts are orthogonal.

### 6) The Designers Republic

**Sources**

- Founded in Sheffield in 1986 by Ian Anderson and Nick Phillips; closed January 2009; Anderson revived it ([Wikipedia](https://en.wikipedia.org/wiki/The_Designers_Republic)). Known for Warp Records sleeves and WipEout (1995) ([same](https://en.wikipedia.org/wiki/The_Designers_Republic), [Mixmag](https://mixmag.net/feature/wipeout-first-rave-inspired-video-game-dance-music-soundtrack-designers-republic-psygnosis)). Studio site: [thedesignersrepublic.com](https://www.thedesignersrepublic.com/) (returned no readable text).
- WipEout: Futurism (Read-Only Memory), 320 pp., written by Duncan Harris, art-directed by TDR alumnus Michael C Place of Studio Build ([Creative Boom](https://www.creativeboom.com/books/wipeout-futurism/), [Time Extension](https://www.timeextension.com/news/2024/09/read-only-memory-gives-sneak-peek-at-upcoming-wipeout-futurism-book)). Place: "We approached the work as though these things were real, it was world-building really" ([Time Extension](https://www.timeextension.com/news/2024/01/we-approached-the-work-as-though-these-things-were-real-says-wipeout-graphic-designer)).
- The A to Z of The Designers Republic (Unit Editions, 2019) ([SLQ blog](https://www.slq.qld.gov.au/blog/ian-anderson-designers-republictm)).
- Marathon's art director lists TDR among Marathon's influences ([80.lv](https://80.lv/articles/marathon-art-director-shares-the-team-s-creative-influences)).

**Analysis**

- Typography: type as image; extreme scale contrast; fake corporate slogans and trademark marks as decoration.
- Grid: Swiss grid used, then broken on purpose.
- Colour: flat brights, often a single fluorescent against black or white.
- Framing: logos-as-badges, product-code strings, pictograms.
- The lesson to take is Place's "as though these things were real": invent the fictional company's identity system first, then derive the UI from it.
- **Diagonal: heavy in WipEout racing graphics** (speed slants, chevrons); much of the Warp sleeve work is orthogonal. Flag per image.

### 7) Marathon (Bungie, launched 2026-03-05)

**Sources**

- Joseph Cross, then art director, in a May 2023 thread: "simplified/deconstructed universal design language", "strong graphic design and color statements". Influences named: Wipeout, original Marathon, MGS2, Death Stranding, Mirror's Edge, Aeon Flux, Ghost in the Shell, Alberto Mielgo, Otomo, Koji Morimoto, Chris Cunningham, MotoGP, F1, high fashion, and The Designers Republic ([80.lv](https://80.lv/articles/marathon-art-director-shares-the-team-s-creative-influences)).
- Cross on the pivot from "high fidelity realism" to "a more [stylistic] graphic simplified approach" (Learned Squared podcast, via [Vice, 2025-04-18](https://www.vice.com/en/article/bungie-marathon-art-director-responds-to-criticism-that-the-game-is-too-bleak-looking/)). Creative Bloq summarises it as "graphic realism", drawing on Wipeout and Ghost in the Shell ([Creative Bloq, 2025-04-08](https://www.creativebloq.com/3d/video-game-design/bungies-art-director-explains-marathons-controversial-art-style)).
- Cross exit interview: IKEA in the style guide "because of their incredibly well-designed functional modular furniture"; _Prospect_ "a huge influence on us very early"; colour and graphic design pushed "into sort of a more playful space" ([ReaderGrev, 2026-01-20](https://www.readergrev.com/p/exit-interview-joseph-cross-marathon)).
- UI reception: the "fontslop" debate, about 20 font combinations on one menu page per a YouTube critic. UI designer Elliott Gray said the team would work on inventory, navigation and information density but "don't think for a second that we're gonna remove the SAUCE from the UI" ([Kotaku, 2026-03-03](https://kotaku.com/marathon-ui-fontslop-menus-bungie-2000675332)).
- Bungie Art Blast on ArtStation Magazine (2026-06): "Graphic design became one of our most powerful worldbuilding tools" ([ArtStation Magazine](https://magazine.artstation.com/2026/06/bungie-marathon-art-blast/); quote via search summary, page refused fetch).
- Announcement trailer by Antibody (Patrick Clair, Raoul Marks), GUIs credited to Michael Rigley ([Stash](https://www.stashmedia.tv/antibody-bungie-marathon-announcement-trailer/)). That explains the michael-rigley files already in docs/references/marathon/.
- Bungie has posted a Marathon UI/UX Director role ([Bungie careers](https://careers.bungie.com/jobs/5921280004/marathon-ui-ux-director)).
- No interfaceingame entry (404). No GDC talk on Marathon's UI found.

**Analysis**

- Take: the colour-block statements, sector/serial codes, decal sheets as texture, modular IKEA-like component logic.
- Avoid: the "fontslop" lesson is direct. Cap the system at two families (Orbitron + Geist Mono) and three or four weights, and let codes and rules carry the noise instead of extra faces.
- **Diagonal: accent to heavy.** Tilted decal strips and angled callouts appear often. Flag per image; your existing marathon/ refs need a `diagonal` value.

### 8) Cyberpunk 2077 (CD Projekt Red)

**Sources**

- "Cyberpunk 2077—User Interface (Part 1)" by Vladimír Vilimovský, Senior UI Artist at CDPR since 2018. It covers the UI for the first gameplay trailer, the UI team's art bible and environment screens ([Behance](<https://www.behance.net/gallery/118663901/Cyberpunk-2077User-Interface-(Part-1)>); contents per search summary, Behance refused the fetch). Part 2 credits the UI art team led by Robert Bielecki ([Behance Part 2](https://www.behance.net/gallery/133185623/Cyberpunk-2077User-Interface-%28Part-2%29); Bielecki's profile: [behance.net/sagat](https://www.behance.net/sagat)).
- In-game ads and motion by a CDPR motion designer ([Behance](https://behance.net/gallery/131293967/Cyberpunk-2077-UIUX-In-game-Ads)).
- Type: Rajdhani for most UI, Orbitron for secondary and small decorative text; Blender on in-world screens ([Fonts In Use](https://www.fontsinuse.com/uses/60926/cyberpunk-2077-video-game)). You already use Orbitron, the same role CDPR gave it, though for headings rather than decoration.
- GDC Showcase 2023, "User Interface in 'Cyberpunk 2077': Challenges and Optimizations", Arkadiusz Antonik: UI tech, thousands of UI instances, performance pipelines ([GDC Vault](https://gdcvault.com/play/1034160/User-Interface-in-Cyberpunk-2077)).
- Critique: the HUD carries "too much information"; the map's single red fails to separate zones; blinking markers are overused ([Interface In Game](https://interfaceingame.com/articles/cyberpunk-2077-ux-ui-critique)). Game page: [interfaceingame.com/games/cyberpunk-2077](https://interfaceingame.com/games/cyberpunk-2077/).

**Analysis: what works without slants** (check against the Part 1 images; I could not view them)

- Works: thin-rule data tables with right-aligned numerals; vertical stat bars; the red/cyan pairing used as primary versus secondary state; glitch and scan as transitions rather than permanent decoration; dense small-caps metadata strings; framed portrait panels with corner ticks instead of chamfers.
- Needs a slant swap: clipped or chamfered corners become square corners plus corner ticks (your crosshair marks); parallelogram tabs become rectangular tabs with a 2px active rule; skewed headings become straight Orbitron with wide tracking.
- Avoid: the one-red-for-everything problem the critique names. Your tier colours already solve it.
- **Diagonal: heavy** in framing (corners, tabs), but the content inside the frames is mostly orthogonal.

---

## Q3. Designers to learn process from

| Handle                                                                       | Who (verified where linked)                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Specialty                                                  | What they share                                                                                                                                                               | Worth learning for this style                                                                                                                     |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| [x.com/tdeser](https://x.com/tdeser)                                         | "Serge", Brass Hands, "Design Operations Unit – Brand Designer" (**unverified**: X refused the fetch; from a search summary of the profile). Surname unknown.                                                                                                                                                                                                                                                                                                                        | Brand design for hard-tech                                 | Posts "design drills" sets (per the same summary)                                                                                                                             | The Brass Hands house style: military-ops copy, spec-sheet branding. Read with Kyle Anthony Miller below.                                         |
| [x.com/kyleanthony](https://x.com/kyleanthony)                               | Kyle Anthony Miller, runs Brass Hands; "An American brand designer, designing for the new industrial age" ([brasshands.com](https://brasshands.com/)). Dribbble: B2B startup branding for 15 years, clients Square, Cloudflare, Squarespace, Hired, Sun Basket ([Dribbble](https://dribbble.com/kyleanthonymiller/about)). 2016 interview as founder of Kyle Miller Creative, Austin ([Dribbble Stories](https://dribbble.com/stories/2016/04/19/timeout-with-kyle-anthony-miller)). | Brand identity for AI, robotics, defense                   | Brand guides and pitch decks on Dribbble ([Dribbble](https://dribbble.com/kyleanthonymiller?page=3)); a Gumroad ([kyleanthony.gumroad.com](https://kyleanthony.gumroad.com/)) | The best live example of "neo-industrial" applied to brand systems. Study his brand-guide pages for type scale and grid.                          |
| [x.com/creativemints](https://x.com/creativemints)                           | "Mike, Creative Mints", Prague; on Dribbble since 2011; UI/visual, illustration, brand ([Dribbble](https://dribbble.com/creativemints/about)). Full name **unverified**.                                                                                                                                                                                                                                                                                                             | Polished UI shots, icons, illustration                     | Dribbble shots and projects ([Dribbble](https://dribbble.com/creativemints))                                                                                                  | Craft and finish: icon sets, light and material. Less relevant to the derelict style itself.                                                      |
| [x.com/0xhammermann](https://x.com/0xhammermann)                             | "Hammermann": crypto/Web3 product and brand UI; posts a daily "design exploration" series ([posts.design capture](https://posts.design/benji-taylor-stageshow-a-skill-that-helps-your-2026-10-31)). A Dribbble account "Hammermann" with Arbitrum, Lido, Phantom and Aave concepts ([Dribbble](https://dribbble.com/Hammermann)) is **probably but not verifiably** the same person. Real name **unverified**.                                                                       | Fintech dashboards, landing pages, Rive micro-interactions | Daily explorations; motion shots                                                                                                                                              | Daily-drill discipline; dense dark dashboards; micro-interaction timing.                                                                          |
| [x.com/DmitryKurash](https://x.com/DmitryKurash/)                            | Dmitry Kurash, digital designer, Moscow; teaches at the British Higher School of Art & Design ([Behance](https://www.behance.net/kurash), [Dribbble](https://dribbble.com/kurash), [Layers](https://layers.to/dmitrykurash))                                                                                                                                                                                                                                                         | Websites, brand, motion                                    | Has shared a toolkit for producing videos with Claude (per a search summary of his X; **unverified**)                                                                         | Teaching-grade explanations; AI-assisted motion workflow.                                                                                         |
| [behance.net/vladimirvilimovsky](https://www.behance.net/vladimirvilimovsky) | Vladimír Vilimovský, Senior UI Artist on Cyberpunk 2077 at CDPR since 2018; credited for graphic design, UI art, animation and implementation ([Behance Part 2](https://www.behance.net/gallery/133185623/Cyberpunk-2077User-Interface-%28Part-2%29)). Prague illustrator featured by Booooooom in 2017 ([Booooooom](https://www.booooooom.com/2017/12/19/editor-pick-vladimir-vilimovsky/)).                                                                                        | Game UI art, diegetic screens, illustration                | Two long Behance case studies, including the UI art bible pages                                                                                                               | The closest match to your target. The art bible pages show how a UI team writes rules others can follow, which is what your ADRs and manifest do. |

### Five more to follow

| Who                                                                                       | Why                                                                                                                                                                                                                           | Sources                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Territory Studio** (David Sheldon-Hicks, Nick Glover; London, SF, Barcelona; est. 2010) | Film FUI (Blade Runner 2049, Avengers) and game UI. Their game process: mood boards, UX wireframes and flows, concepts, menu/HUD iteration, animation prototypes, engine-ready art; they build in Unreal and Unity themselves | [Territory about](https://territorystudio.com/about-us/), [Interface In Game interview](https://interfaceingame.com/articles/interview-with-david-sheldon-hicks), [Pushing Pixels](https://www.pushing-pixels.org/2014/08/07/the-craft-of-screen-graphics-and-movie-user-interfaces-interview-with-david-sheldon-hicks-of-territory-studio.html) |
| **Ash Thorp** / ALT Creative                                                              | Ender's Game UI (lead graphic designer, about 650 Photoshop files), Ghost in the Shell (2017), CoD: Infinite Warfare UI                                                                                                       | [ALT Creative: Ender's Game](https://altcinc.com/work/endersgame), [ALT: GitS](https://altcinc.com/work/gits), [Wikipedia](https://en.wikipedia.org/wiki/Ash_Thorp)                                                                                                                                                                              |
| **Michael Rigley**                                                                        | Credited for GUIs on Marathon's announcement trailer; already in your refs                                                                                                                                                    | [Stash](https://www.stashmedia.tv/antibody-bungie-marathon-announcement-trailer/)                                                                                                                                                                                                                                                                |
| **Robert Bielecki**                                                                       | UI Art Lead on Cyberpunk 2077                                                                                                                                                                                                 | [Behance](https://www.behance.net/sagat); credit in [Part 2](https://www.behance.net/gallery/133185623/Cyberpunk-2077User-Interface-%28Part-2%29)                                                                                                                                                                                                |
| **David Candland** (Bungie)                                                               | Destiny UI design lead; GDC talk on iterating the interface                                                                                                                                                                   | [GDC Vault](https://gdcvault.com/play/1023107/Tenacious-Design-and-The-Interface)                                                                                                                                                                                                                                                                |
| **Michael C Place / Studio Build**                                                        | TDR alumnus; WipEout identity; art-directed WipEout: Futurism                                                                                                                                                                 | [Time Extension](https://www.timeextension.com/news/2024/01/we-approached-the-work-as-though-these-things-were-real-says-wipeout-graphic-designer)                                                                                                                                                                                               |

Also useful as reference hosts: Interface In Game ([games list](https://interfaceingame.com/games/)), HUDS+GUIS ([Cyberpunk entry](https://www.hudsandguis.com/home/2019/cyberpunk-2077)) and Sci-Fi Interfaces ([Territory Q&A](https://scifiinterfaces.com/tag/territory-studio/)).

## Could not verify

- Behance project contents (Part 1 and Part 2), Bielecki's profile, ArtStation Magazine's Marathon Art Blast, gameuidatabase.com and every X profile refused automated fetches. Facts about them come from search-engine summaries and are marked.
- Cosmos and Milanote pricing; Are.na, tldraw and Framer pricing (not checked).
- Figma: which seat you have. Run `whoami` on the Figma MCP to see it before relying on write-to-canvas.
- The exact date the Figma write beta ends, and post-beta pricing (not published).
- Real names behind @0xhammermann and @creativemints; Serge's surname; that the Dribbble "Hammermann" is the same person.
- Whether the AC6 art book includes UI art; any named Lost Planet UI designer; any Destiny 2-specific UI talk.
- MIL-STD-38784 and ASME Y14 title-block specifics.
