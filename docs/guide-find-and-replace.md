# Find and Replace

Renamed a character, a town or a magic sword? Find and replace changes a word or phrase everywhere players read it, in one go. You see every place first, can keep any of them as they are, and one Undo puts everything back.

## Open it

1. Click **Find in project** in the bar above the editor.
2. Click **Replace…** at the top of the window.

The window's title changes to **Find and replace**. To go back to plain searching, click **Just find**.

## Replace a word, step by step

Say your character *Al* is now called *Albert*.

1. In the first box, type what to find: `Al`.
2. In **Replace with…**, type the new text: `Albert`.
3. Tick **Whole words only**, so *Also* and *Alarm* aren't changed.
4. Tick **Match capitals** if capitals matter. Without it, `al`, `Al` and `AL` all count.
5. Read the list. The status line says how many places it found (**Places found: 5**), and each place shows:
   - where it is, for example *Scene: Rooftop › Command 1: Dialogue — Mia: "Al said…" › Text*;
   - a preview of the change: the old words crossed out in red, the new words in green, with a little of the text around them;
   - **×2** (or more) when the words appear more than once in that place.
6. **Untick** any place you want to keep as it is.
7. Click **Replace ticked (4)**.

The status line says **Places changed: 4. Press Ctrl+Z to put them back.**

## What it changes

Find and replace works on the text players read:
- dialogue lines and narration;
- choice answers;
- phone texts and messages;
- text shown with Show Text, and text in buttons;
- character names;
- item names and descriptions;
- text on your screens and menus;
- the labels players see for variables.

It **never** changes:
- scene names, label names or other names only you see in the editor;
- file names of pictures, sounds and videos;
- anything Flourish uses to link things together, so nothing breaks.

Changing a **character's name** here renames the character everywhere, including the name shown above their lines. If you only want to change the lines and keep the name, untick the place that says *Character: …*.

## Text codes and effects stay safe

Lines can hold codes like `[pause 1]`, `[shake]…[/shake]` or `[br]`, and text effects on part of a line. Find and replace steps around them:
- searching for *shake* changes the word *shake* in your story, but never the `[shake]` code;
- a line with a text effect on part of it keeps its effect working after the replace. Only when you replace all the words of that part with nothing, the effect goes too, since there's nothing left to show it on.

Variable names in curly brackets, like `{Gold}`, are normal text: if you search for *Gold* with Whole words only, `{Gold}` is found too. Untick it if you want to keep it.

## Narrow it down

- The **area** list (it says **All areas**) limits the search to one kind of place, for example only scenes or only characters.
- **Match capitals** and **Whole words only** can be changed at any time; the list updates straight away.
- Click the location of any place to jump there and look at it. (The window closes; open it again to carry on.)

## Undo

All the changes are made in one step. **One Ctrl+Z puts every one of them back.**

For extra safety before a big rename, save your project first. Then you can also go back with **[Version History](guide-version-history.html)**.

## Find without replacing

Without **Replace…**, Find in project is a search across your whole project: names, dialogue, descriptions, notes on commands, story bible sections and more. Type a few words; every result must contain all of them. Click a result to go there. It shows up to 100 results; type more words to narrow it.

## Examples

| Find | Replace with | Ticks | Result |
| --- | --- | --- | --- |
| `Al` | `Albert` | Whole words, Match capitals | *Al said* → *Albert said*; *Also* stays. |
| `colour` | `color` | (none) | *Colour* and *colour* both change. |
| `Mr. Smith` | `Dr. Smith` | Match capitals | Every *Mr. Smith* becomes *Dr. Smith*. |
| `...` | `…` | (none) | Three dots become one ellipsis character. |

## Troubleshooting

**It found words inside other words.**
Tick **Whole words only**.

**It changed the character's name and I didn't want that.**
Press Ctrl+Z, then replace again with the *Character* place unticked.

**A place I expected isn't listed.**
Only text players read is searched. Scene names, file names and notes aren't replaced. Check the spelling, and untick Match capitals and Whole words only to find more.

**The list is long.**
Use the area list to search one kind of place at a time, or type a longer phrase.
