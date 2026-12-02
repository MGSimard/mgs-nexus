type Axes = Record<string, readonly string[]>;

export type Selection<V extends Axes> = { [K in keyof V]: V[K][number] };

type Table<V extends Axes, S extends Record<string, Record<string, unknown>>> = {
  variants: V;
  defaults: Selection<V>;
  states?: S;
  exclude?: readonly (Partial<Selection<V>> & { state?: keyof S & string })[];
};

export type Variants<
  V extends Axes = Axes,
  S extends Record<string, Record<string, unknown>> = Record<string, Record<string, unknown>>,
> = {
  variants: V;
  defaults: Selection<V>;
  states: S;
  data(props: Partial<Selection<V>>): Record<`data-${string}`, string>;
  combos(): Selection<V>[];
  shows(combo: Selection<V>, state: string): boolean;
};

export type VariantProps<T> =
  T extends Variants<infer V, Record<string, Record<string, unknown>>> ? Partial<Selection<V>> : never;

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export function defineVariants<
  const V extends Axes,
  const S extends Record<string, Record<string, unknown>> = Record<never, never>,
>(table: Table<V, S>): Variants<V, S> {
  const axes = Object.keys(table.variants) as (keyof V & string)[];
  const exclude = table.exclude ?? [];
  const matches = (row: Selection<V>, rule: Record<string, unknown>) =>
    Object.entries(rule).every(([axis, value]) => row[axis] === value);
  const excluded = (row: Selection<V>) =>
    exclude.some(({ state, ...rule }) => state === undefined && matches(row, rule));
  return {
    variants: table.variants,
    defaults: table.defaults,
    states: table.states ?? ({} as S),
    data(props) {
      return Object.fromEntries(
        axes.map((axis) => [`data-${kebab(axis)}`, props[axis] ?? table.defaults[axis]])
      ) as Record<`data-${string}`, string>;
    },
    combos() {
      return axes
        .reduce<Selection<V>[]>(
          (rows, axis) => rows.flatMap((row) => table.variants[axis]!.map((value) => ({ ...row, [axis]: value }))),
          [{} as Selection<V>]
        )
        .filter((row) => !excluded(row));
    },
    shows(combo, state) {
      return !exclude.some(({ state: excludedState, ...rule }) => excludedState === state && matches(combo, rule));
    },
  };
}
