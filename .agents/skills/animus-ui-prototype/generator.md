# When there's only a mood

The user will know it when they see it, so more guesses won't find it. Work out what makes the look, then give them something that draws it.

1. **Find where the look comes from.** Start from the user's own words, exactly as they said them. Research how it was first made: the tool, the material, the era. Its quirks come from what that process couldn't do, so copying the limits copies the style. Learn what its patterns are called, because a name can be looked up and asked for.
2. **Write five to ten rules**, each one a limit, such as "three colours at most" or "edges are never clean". Let the user cross some out before there's any code.
3. **Build from what's left.** If the rules lead to one result, build it as a version in the prototype. If the look can vary without end, build a generator on a throwaway page:
   - The rules are fixed. Everything else is a slider, and no slider can reach a broken picture.
   - A click draws a new one, and one seed feeds all the randomness. Otherwise a saved picture can't be drawn again.
   - Save writes every setting to a file, seed included, and shows the saved ones in a row to compare.
4. **When they pick one**, have the real page read the saved file with the same drawing code, or export it as an image. Then clean up as in Keep, unless they want the generator for the next picture.
