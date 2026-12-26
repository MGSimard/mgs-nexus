import { globSync, readFileSync } from "node:fs";
import stylelint, { type RuleBase } from "stylelint";

type Root = Parameters<ReturnType<RuleBase>>[0];
type Flag = (node: Root["nodes"][number], word: string, message: string) => void;

const designRule = (name: string, check: (root: Root, flag: Flag) => void) => {
  const ruleName = `mgs-design/${name}`;
  const rule: RuleBase = (enabled) => (root, result) => {
    if (!enabled) return;
    check(root, (node, word, message) =>
      stylelint.utils.report({ ruleName, result, node, word, message: `${message} (${ruleName})` })
    );
  };
  return stylelint.createPlugin(ruleName, Object.assign(rule, { ruleName, messages: {} }));
};

interface Ancestor {
  type: string;
  params?: string;
  parent?: unknown;
}

const inHoverQuery = (node: Ancestor | undefined): boolean =>
  node !== undefined &&
  (/\(hover:\s*hover\)/.test(node.params ?? "") || inHoverQuery(node.parent as Ancestor | undefined));

const hoverInQuery = designRule("hover-in-query", (root, flag) => {
  root.walkRules(/:hover/, (rule) => {
    const styled = rule.selector.replace(/:not\([^()]*\)/g, "").includes(":hover");
    if (!styled || inHoverQuery(rule.parent)) return;
    flag(
      rule,
      ":hover",
      "Put :hover inside `@media (hover: hover) and (pointer: fine)`, or a tapped item stays lit. Keep :active outside it. See docs/design/interaction.md."
    );
  });
});

// Set by ui-sdk, and by `weave` in src/lib/woven.ts, which puts the names together from parts.
const SET_ELSEWHERE = /^--(transform-origin|n?[xywh])$/;

let set: Set<string> | undefined;
/** Every custom property the site names anywhere but in a `var()`, so one set in markup or a script counts too. */
const setProperties = () =>
  (set ??= new Set(
    [...globSync("src/**/*.{astro,css,ts}"), "astro.config.ts"].flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/(?<![\w-])(var\(\s*)?(--[a-z][\w-]*)/gi)].flatMap(([, use, name]) =>
        use || !name ? [] : [name]
      )
    )
  ));

const knownToken = designRule("known-token", (root, flag) => {
  root.walkDecls((decl) => {
    for (const [, name = ""] of decl.value.matchAll(/var\(\s*(--[\w-]+)/g)) {
      if (setProperties().has(name) || SET_ELSEWHERE.test(name)) continue;
      flag(decl, name, `Nothing sets ${name}, so this does nothing. The tokens are in src/css/global.css.`);
    }
  });
});

export default [hoverInQuery, knownToken];
