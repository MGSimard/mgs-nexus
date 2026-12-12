import { resolve } from "node:path";
import type { AstroIntegration } from "astro";
import { saveMissing, SNAPSHOTS, type Bookmark } from "../lib/snapshots.ts";

const LIST = "src/content/intel/bookmarks.ts";

export const saveBookmarks = (): AstroIntegration => ({
  name: "save-bookmarks",
  hooks: {
    "astro:server:setup": ({ server, refreshContent, logger }) => {
      const { httpServer, config } = server;
      if (!httpServer) return;
      const save = async () => {
        try {
          server.moduleGraph.onFileChange(`${config.root}/${LIST}`);
          const { bookmarks } = (await server.ssrLoadModule(`/${LIST}`)) as { bookmarks: readonly Bookmark[] };
          const problems = await saveMissing(resolve(config.root, SNAPSHOTS), bookmarks);
          for (const problem of problems) logger.error(problem);
          await refreshContent?.({ loaders: ["bookmarks"], context: { bookmarks } });
        } catch (error) {
          logger.error(`The bookmark list couldn't be saved: ${error instanceof Error ? error.message : error}`);
        }
      };
      let queue = Promise.resolve();
      const enqueue = () => {
        queue = queue.then(save);
      };
      if (httpServer.listening) enqueue();
      else httpServer.once("listening", enqueue);
      server.watcher.on("change", (path) => {
        if (resolve(path) === resolve(config.root, LIST)) enqueue();
      });
    },
  },
});
