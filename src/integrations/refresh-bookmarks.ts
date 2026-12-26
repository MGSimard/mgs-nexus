import { resolve } from "node:path";
import type { AstroIntegration } from "astro";
import { BOOKMARKS, type Bookmark } from "../lib/snapshots.ts";

/** Shows a bookmark in dev as soon as the list is saved, because Astro only reads it when the server starts. */
export const refreshBookmarks = (): AstroIntegration => ({
  name: "refresh-bookmarks",
  hooks: {
    "astro:server:setup": ({ server, refreshContent, logger }) => {
      const refresh = async () => {
        try {
          server.moduleGraph.onFileChange(`${server.config.root}/${BOOKMARKS}`);
          const { bookmarks } = (await server.ssrLoadModule(`/${BOOKMARKS}`)) as { bookmarks: readonly Bookmark[] };
          await refreshContent?.({ loaders: ["bookmarks"], context: { bookmarks } });
        } catch (error) {
          logger.error(`The bookmark list couldn't be read: ${error instanceof Error ? error.message : error}`);
        }
      };
      let queue = Promise.resolve();
      server.watcher.on("change", (path) => {
        if (resolve(path) === resolve(server.config.root, BOOKMARKS)) queue = queue.then(refresh);
      });
    },
  },
});
