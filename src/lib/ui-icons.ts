const glyphs = {
  play: `<path d="M4.75 3.25v9.5l7.75-4.75z"/>`,
  pause: `<path d="M3.75 3.25h3v9.5h-3zM9.25 3.25h3v9.5h-3z"/>`,
  previous: `<path d="M13.25 6.25h-5.5v-3.5l-5 5.25 5 5.25v-3.5h5.5z"/>`,
  next: `<path d="M2.75 6.25h5.5v-3.5l5 5.25-5 5.25v-3.5h-5.5z"/>`,
  expand: `<path d="M2.75 2.75h4.5v2h-2.5v2.5h-2zM13.25 2.75h-4.5v2h2.5v2.5h2zM13.25 13.25h-4.5v-2h2.5v-2.5h2zM2.75 13.25h4.5v-2h-2.5v-2.5h-2z"/>`,
  close: `<path d="M3.5 2.25 8 6.75l4.5-4.5 1.25 1.25L9.25 8l4.5 4.5-1.25 1.25L8 9.25l-4.5 4.5-1.25-1.25L6.75 8 2.25 3.5z"/>`,
} as const;

export type UiIcon = keyof typeof glyphs;

export const uiIcon = (name: UiIcon) =>
  `<svg class="ui-icon" viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="round">${glyphs[name]}</svg>`;
