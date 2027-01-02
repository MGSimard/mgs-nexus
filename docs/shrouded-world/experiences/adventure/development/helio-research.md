# How much language does Helio need?

**Proposals.** Heliograph reads no chapter files yet, and nothing here is settled. The crossing and the observatory are examples from possible stories.

Helio has two jobs: describe what's in the world, and describe what a player can change. One fact can feed both. A delivery that arrives changes the register and opens a route.

## Three ways to write a chapter

| Approach                                                                                               | Good at                                                       | Costs                                              |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | -------------------------------------------------- |
| Plain Blood                                                                                            | Anything computed, such as carved stone                       | A rebuild for every edit                           |
| An existing format, such as [TOML](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/toml/README.md) | Small edits by hand or by an agent, with a parser that exists | Conditions get wordy                               |
| A `.helio` language of its own                                                                         | Reads in the author's terms                                   | A parser, good errors and edits that keep comments |

Start with the same records in Blood and in a data file. A language of its own has to earn its place by making edits we repeat much shorter or safer.

Whichever wins, everything a player or a link refers to needs a permanent name. In the test scene a sample's roughness is part of its name, so changing its finish changes what it is.

## Rules the website can play

A rule names an event, a condition and what changes. It reads the old state, writes every change at once, then shows the new view and plays its sounds. A failed condition changes nothing but still needs something to see or hear. Two rules that match at once are an error, so their order in the file never decides a puzzle.

## How many pictures

In the [unfinished crossing](../gameplay/puzzles-and-interactions.md#example--an-unfinished-crossing), take a bay, a register close-up and a car. Powering the right bay brings the car and punches the register, and a recording in the car plays once. That makes eight states and five pictures, because hearing the recording changes nothing on screen.

The [observatory](../observatory.md) is harder. A control with 12 stops and four lamps gives one view 192 pictures, or 3,072 if the previous lamps show too. There, try the moving part as a layer or a clip over one picture. That fails when it changes the light in the room, so compare it with full renders at the two most different settings.

Walk the states from the start and keep one picture for all that look the same. Then walk back from the endings. A state the second walk never reaches is a dead end, even when every view in it has an exit.

## What an edit costs

| Edit                                            | New work                                                 |
| ----------------------------------------------- | -------------------------------------------------------- |
| A rule                                          | New pictures only for states that can now be reached     |
| The mix of the lamps, exposure or film          | None of the light. It can be mixed again                 |
| A lamp's shape or place, an object or a surface | New light in every view it could reach, mirrors included |
| Focus                                           | New light, and the same click map                        |

Save the click map with the picture it belongs to. Finished pictures carve finer stone than the live view, so a map made again after a change to the light could miss the edge the player sees. Maps should hold an object's permanent name. A position in a list changes when the list does.

## What the website gets

Pictures, click maps, sounds and a table of the states already walked. Each entry has a state, an action and where it leads, so the website needs no Helio reader. If a chapter like the observatory makes the table too large, compare a small rule reader with [Blood built for WebAssembly](https://github.com/anomalyco/blood/blob/v0.0.30/docs/guide/ffi.md#webassembly). Saves hold the view and the facts by name, so an old save survives a new export.

## Try first

1. Write Roughness & metal in Blood and in one data file. Move a sample, change a finish and break a reference. Compare the edits and the errors.
2. Play the crossing with placeholder pictures, including a wrong attempt, an early guess and a reload.
3. Turn one mirror as a layer and as full pictures, and look for the shortcut.
