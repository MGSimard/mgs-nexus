type Axes = Record<string, readonly string[]>;

export type Selection<V extends Axes> = { [K in keyof V]: V[K][number] };

type Table<V extends Axes> = {
  variants: V;
  defaults: Selection<V>;
};

export type Variants<V extends Axes = Axes> = {
  variants: V;
  defaults: Selection<V>;
  data(props: Partial<Selection<V>>): Record<`data-${string}`, string>;
};

export type VariantProps<T> = T extends Variants<infer V> ? Partial<Selection<V>> : never;

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export function defineVariants<const V extends Axes>(table: Table<V>): Variants<V> {
  const axes = Object.keys(table.variants) as (keyof V & string)[];
  return {
    variants: table.variants,
    defaults: table.defaults,
    data(props) {
      return Object.fromEntries(
        axes.map((axis) => [`data-${kebab(axis)}`, props[axis] ?? table.defaults[axis]])
      ) as Record<`data-${string}`, string>;
    },
  };
}
