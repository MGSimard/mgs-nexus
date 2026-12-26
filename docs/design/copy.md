# Copy

Use the names in `GLOSSARY.md`, and none of the words it says to avoid: Work, not Projects. Logs, not Blog.

## Labels

- A command is a verb and its object, in sentence case: `Open dossier`, `Clear search`, `Return to Map`, `View full size`. One word is enough when the object is obvious: `Clear`, `Close`.
- A Tower button is one word: `Search`, `Links`.
- A summary of a section is one short sentence with a full stop: `Finished & ongoing web & gamedev projects.`
- Labels, summaries and overviews join two words with `&`, because it's shorter. `and` stays after a comma, between clauses and in running text: `Tools & services in use, and a few retired.`
- A link says where it goes, even under an in-world heading. The 404 page's heading is `Signal Lost`, and its link is:

```
Correct:    Return to Map
Incorrect:  Go back
```

## Messages

- **Nothing found**: say so, then offer the way out as a button. `Nothing matches your search.` with `Clear search`.
- **Nothing there yet**: one plain sentence. `No entries published yet.`
- **Lost page**: one heading and one link. The tapes already carry the error code.

## Separators

| Mark | Between                                   |
| ---- | ----------------------------------------- |
| `/`  | a Discipline and its Platform             |
| `,`  | tags in a Resources row                   |
| `×`  | repeats in the title ticker and the tapes |
| `\|` | the parts of a page title                 |

Add separators in CSS (`::before`, `::after`) so they stay out of copied text. The page title and the ticker, which is hidden from screen readers, are the exceptions.

## Page titles and descriptions

- Title: `Name | Section | MGSIMARD`, from `SITE_TITLE`.
- Description of a list or system page: `MGS_NEXUS // INTEL // SCOPE_RESOURCES`.
- Description of a page about one thing: its own overview or summary, in plain words.

## Accessible names

- An icon's name says where it goes or what it does: `Source on GitHub`, `Back to Web`, `Previous capture`.
- A link whose visible text isn't enough on its own adds the rest: `{name}'s post on X`.
- Numbered items count from 1: `Capture 3`, `Image 3`.
- State that is only visible gets hidden text: ` (work in progress)` after a WIP project's title.

Links to other sites open in a new tab with `target="_blank" rel="noreferrer"`. Rows, panel bars and credit links show it with the `external` icon.
