const glyphs = {
  "Level Design": `<path d="M13 26H4V6h24v20h-9"/><path d="M17 6v9h5"/><path d="M8 10l4 4M12 10l-4 4"/><path d="M16 26v-5h-6v-3" stroke-linecap="butt" stroke-dasharray="2 2"/>`,
  "Environmental Art": `<path d="M3 25L11 13L16 19L20 15L29 25Z"/><path d="M8.3 17l2 1.6 2-1.6 2 1.4"/><circle cx="23" cy="8" r="2.5"/><path d="M5 29h4M13 29h6M23 29h4"/>`,
  Scripting: `<path d="M10 9L3 16L10 23"/><path d="M22 9L29 16L22 23"/><path d="M18.5 7L13.5 25" stroke-linecap="butt"/>`,
  "3D Modeling": `<path d="M16 4L26 10V22L16 28L6 22V10Z"/><path d="M6 10L16 16L26 10M16 16V28"/>`,
  Design: `<path d="M16 4L23 14L19 25H13L9 14Z"/><path d="M16 5v8" stroke-linecap="butt"/><circle cx="16" cy="15" r="2"/><path d="M12 29h8"/><rect x="2" y="12.5" width="3" height="3"/><rect x="27" y="12.5" width="3" height="3"/><path d="M6 14h3M23 14h3"/>`,
  Frontend: `<path d="M4 6H28V26H4Z"/><path d="M4 11H28"/><path d="M8 15H14V22H8Z"/><path d="M18 15H24M18 18.5H24M18 22H21"/>`,
  Fullstack: `<path d="M16 4L28 10L16 16L4 10Z"/><path d="M4 16L16 22L28 16"/><path d="M4 22L16 28L28 22"/>`,
  "Data Visualization": `<path d="M4 4V28H28"/><path d="M8 27V20H12V27M14 27V15H18V27M20 27V11H24V27"/><path d="M7 14L28 4" stroke-linecap="butt" stroke-dasharray="2 2"/>`,
} as const;

export type Ability = keyof typeof glyphs;

export const abilities = Object.keys(glyphs) as [Ability, ...Ability[]];

export const abilityIcon = (name: Ability) =>
  `<svg class="ability-icon" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square">${glyphs[name]}</svg>`;

export const abilityItem = (name: Ability) => `<li>${abilityIcon(name)}${name}</li>`;
