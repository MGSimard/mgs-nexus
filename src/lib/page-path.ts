// With `build.format: "file"`, Astro.url ends in .html during the build. The canonical URL has to match the
// sitemap, which leaves it out. If the build format changes, change this too.
export const pagePath = (url: URL) => url.pathname.replace(/(\/index)?\.html$/, "") || "/";
