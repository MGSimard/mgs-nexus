# MGS Nexus

The single public website at mgsimard.dev. It holds MGSimard's portfolio, working stack, saved references and notes, and shows how that workspace operates.

## Language

### Site

**Nexus**:
The root website served at mgsimard.dev, and the only place its content lives.
_Avoid_: main site, hub, portfolio site

**Subdomain App**:
A standalone application served on a subdomain of mgsimard.dev, built and versioned separately from the Nexus.
_Avoid_: sub-app, side project, satellite

**Map**:
The landing page's navigation, which draws each section as a region on a map.
_Avoid_: hero nav, region map, menu

**Tower**:
The site's navigation: a column along the right edge of every page except the landing page and the 404 page. It holds the Menu, the pages of the current section, and the page's own main controls.
_Avoid_: header, navbar, sidebar, rail, dock, HUD

**Menu**:
The full-screen view opened from the **Tower**, which shows a tile for each section and zooms the page into its own tile. Its title links to the landing page.
_Avoid_: section list, top sheet, drawer

### Sections

**Work**:
The section of the Nexus showcasing finished or ongoing projects, across web and game development.
_Avoid_: Projects, Portfolio, Webdev, Gamedev

**Stack**:
The section showing the tools and services MGSimard personally uses to make things, picked by hand, along with **Retired** ones. It is not a list of what the Nexus or any project is built with.
_Avoid_: Loadout, Recs, Recommendations, Uses

**Retired**:
A tool in the **Stack** that MGSimard used and has since dropped, whether or not something replaced it.
_Avoid_: deprecated, replaced, alternative, graveyard

**Intel**:
The section collecting external material saved for reference, such as articles, tweets, tools, UI libraries and design references. It is the only place saved material lives.
_Avoid_: Library, Utility, Notes, Field Notes

**Resources**:
The **Intel** page listing saved links, such as articles, tools and UI libraries.
_Avoid_: Links, Sources, INT1

**Bookmarks**:
The **Intel** page showing saved X posts as cards. Each post is a bookmark, kept as a **Snapshot**.
_Avoid_: Tweets, Signals, INT2

**References**:
The **Intel** page showing collections of images saved for inspiration. Each collection is a reference: a person, topic or product, with its own page.
_Avoid_: Inspiration, Visuals, INT3

**Logs**:
The section where MGSimard publishes and readers browse **Logs**.
_Avoid_: Blog, Transmissions

### Design System

**Neo-Derelict**:
The look of the **Nexus**: something built with total precision, then abandoned with the power still on. Its **Surface** still holds, and its **Scenes** show what it was built to hide.
_Avoid_: industrial, cyberpunk, dystopian

**Surface**:
The pages people read or browse, which is all of the **Nexus** except its **Scenes**. It is intact, and everything on it works.
_Avoid_: facade, shell, front

**Scene**:
A page that shows what is behind the **Surface**: the landing page, the **Stack** or the 404 page.
_Avoid_: set piece, backdrop, easter egg

**Maintenance Tunnel**:
The blueprint visible behind the **Surface**. It marks a view behind the scenes, such as the tools that make up the **Stack**.

**Variant**:
A design choice fixed when a component is authored, such as its intent or size.
_Avoid_: Style, flavour, type, mode

**State**:
An interaction condition a component passes through at runtime, such as current, open, checked or invalid.
_Avoid_: Status, variant

**GlyphLava**:
An animated backdrop of glyphs set on a fixed grid, where the glyph shown in each cell follows a slowly flowing pattern, like the blobs in a lava lamp.
_Avoid_: glyph field, noise background, hero background

### Work

**Discipline**:
One of the two kinds of project in **Work**: Web or Game. Each has its own page, linked from the **Tower**.
_Avoid_: section, type, Webdev, Gamedev

**Platform**:
The group a project sits in within its **Discipline**: usually the engine, game or challenge site it was built on, such as Halo Infinite Forge or Frontend Mentor. Web projects built on none are grouped as Personal, or as Professional when they were done in a professional role, for a client, an employer or a company MGSimard co-founded.
_Avoid_: section, category, Joint Projects, Standalone, Solo

**Ability**:
A skill a project put to use, such as Level Design or Scripting, shown on the project with its own icon.
_Avoid_: feature, tag, skill

**WIP**:
A project still being worked on, marked across the background of its **Dossier**.
_Avoid_: badge, draft, unfinished

**Dossier**:
The page for a single Work project, at its own URL, holding its write-up and gallery. When a project rebuilds a place that already exists, such as a map from a game, a film or a show, its write-up says so; nothing else marks it.
_Avoid_: detail page, project page, case study

**Capture**:
A picture of a project on its **Dossier**, such as a screenshot of a map, a site or a script. Pictures in **References** and **Bookmarks** are images.
_Avoid_: screenshot, shot, slide

### Content

**Log**:
A piece of writing by MGSimard with a title, a description, a publication date and a body. A revised **Log** also carries the date of its latest update.
_Avoid_: post, blog post, Transmission, article (an **Intel** article is someone else's writing that was saved)

**Snapshot**:
A local copy of an external item's content and media, captured when the item is added, so the entry survives if the original is deleted or changed. A video is kept as a still, never as a video file.
_Avoid_: cache, mirror, embed
