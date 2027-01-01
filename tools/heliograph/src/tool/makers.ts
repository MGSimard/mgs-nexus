// Hands shapes out to background workers. Each batch gets new workers, so they always run the world as it was last saved.
import type { Made } from "../engine/scene.ts";
import type { Order } from "./maker.ts";

/** The world changed between asking for a shape and making it. */
export class Stale extends Error {}
export const took = new Map<string, number>();
const MANY = Math.max(2, Math.min(8, Math.floor(navigator.hardwareConcurrency * 0.6)));
export function makeAll(orders: Order[], got: (o: Order, m: Made) => void) {
  // The slowest go first, so none of them is left running alone at the end.
  const line = [...orders].sort((a, b) => (took.get(b.thing) ?? 1e9) - (took.get(a.thing) ?? 1e9)),
    pool: Worker[] = [];
  let left = line.length,
    finish: (on: boolean) => void = () => {};
  const end = () => {
      for (const w of pool) w.terminate();
    },
    done = new Promise<boolean>((ok, no) => {
      finish = ok;
      if (!left) return ok(true);
      for (let i = Math.min(MANY, line.length); i > 0; i--) {
        const w = new Worker(new URL("./maker.ts", import.meta.url), { type: "module" });
        pool.push(w);
        let o: Order | undefined;
        const next = () => {
          o = line.shift();
          if (o) w.postMessage(o);
          else w.terminate();
        };
        w.addEventListener(
          "message",
          ({ data: r }: MessageEvent<{ made?: Made; ms?: number; stale?: boolean; error?: string }>) => {
            if (!r.made) {
              end();
              return no(r.stale ? new Stale() : new Error(r.error));
            }
            took.set(o!.thing, r.ms!);
            got(o!, r.made);
            if (!--left) {
              end();
              return ok(true);
            }
            next();
          }
        );
        w.addEventListener("error", (e) => {
          end();
          no(new Error(e.message || "A background worker couldn't start."));
        });
        next();
      }
    });
  return {
    done,
    stop() {
      end();
      finish(false);
    },
  };
}
