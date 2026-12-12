const glyphs = {
  play: `<path d="M4.75 3.25v9.5l7.75-4.75z"/>`,
  pause: `<path d="M3.75 3.25h3v9.5h-3zM9.25 3.25h3v9.5h-3z"/>`,
  previous: `<path d="M13.25 6.25h-5.5v-3.5l-5 5.25 5 5.25v-3.5h5.5z"/>`,
  next: `<path d="M2.75 6.25h5.5v-3.5l5 5.25-5 5.25v-3.5h-5.5z"/>`,
  chevron: `<path d="M4.5 2.5h3.25L13 8l-5.25 5.5H4.5L9.75 8z"/>`,
  expand: `<path d="M2.75 2.75h4.5v2h-2.5v2.5h-2zM13.25 2.75h-4.5v2h2.5v2.5h2zM13.25 13.25h-4.5v-2h2.5v-2.5h2zM2.75 13.25h4.5v-2h-2.5v-2.5h-2z"/>`,
  close: `<path d="M3.5 2.25 8 6.75l4.5-4.5 1.25 1.25L9.25 8l4.5 4.5-1.25 1.25L8 9.25l-4.5 4.5-1.25-1.25L6.75 8 2.25 3.5z"/>`,
  back: `<path d="M2.75 5.5 6.5 2.25V4.5h6.75v8.75h-5.5v-2h3.5V6.5H6.5v2.25z"/>`,
  web: `<path d="M1.75 2.25h12.5v11.5H1.75zM3.25 5.5v6.75h9.5V5.5z"/><path d="M6.5 6.75h4v4H9V9.31l-2.47 2.47-1.06-1.06 2.47-2.47H6.5z"/>`,
  game: `<path d="M1.75 6 4 4h8l2.25 2v5l-1.5 1.25-2.25-2h-5l-2.25 2-1.5-1.25zM4.5 6.5v1h-1v1h1v1h1v-1h1v-1h-1v-1zM10.25 6.75v1h1v-1zM11.75 8.25v1h1v-1z"/>`,
  external: `<path d="M5.5 3H13v7.5h-2V6.41l-6.54 6.55-1.42-1.42L9.59 5H5.5z"/>`,
  source: `<path d="M3.25 2.25 6 4.25h4l2.75-2v5.5L11 9.75H9.75v4h-3.5v-4H5L3.25 7.75z"/><path d="M6.25 11.5h-.94L3.78 9.97l-1.06 1.06L4.69 13h1.56z"/>`,
  star: `<path d="M8 1.5 9.9 5.9l4.6.4-3.5 3.1 1.1 4.6L8 11.5 3.9 14 5 9.4 1.5 6.3l4.6-.4z"/>`,
} as const;

export type UiIcon = keyof typeof glyphs;

export const uiIcon = (name: UiIcon) =>
  `<svg class="ui-icon" viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" fill="currentColor" fill-rule="evenodd">${glyphs[name]}</svg>`;
