const glyphs = {
  play: `<path d="M4.75 3.25v9.5l7.75-4.75z"/>`,
  pause: `<path d="M3.75 3.25h3v9.5h-3zM9.25 3.25h3v9.5h-3z"/>`,
  previous: `<path d="M13.25 6.25h-5.5v-3.5l-5 5.25 5 5.25v-3.5h5.5z"/>`,
  next: `<path d="M2.75 6.25h5.5v-3.5l5 5.25-5 5.25v-3.5h-5.5z"/>`,
} as const;

export type UiIcon = keyof typeof glyphs;

export const uiIcon = (name: UiIcon) =>
  `<svg class="ui-icon" viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="round">${glyphs[name]}</svg>`;
