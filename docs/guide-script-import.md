# Import a Script

Already wrote your story in Word, Google Docs, a notes app or a writing tool? Flourish can turn that script into scenes for you: lines of dialogue, narration, choices, backgrounds, characters appearing and leaving, music, sounds and variables.

You see everything the script will make before anything is added, and one Undo takes the whole import back.

## Open the import window

1. Open the **Scenes** tab.
2. In the Scenes panel, click **Script ▾**, then **Import a script…**.
3. The **Import a script** window opens.

Then either:
- **paste** your script into the big box, or
- click **Open a file…** and pick a `.txt`, `.md` (Markdown) or `.docx` (Word) file. Google Docs: use **File → Download → Microsoft Word (.docx)** first.

The window has a short **How to write it** reminder, and the right side shows what your script makes as you type or paste.

## A complete example

Paste this into the window to see how it works:

```
# The cafe
[background Cafe]
[music Rainy day]
[show June smile]
June: You came!
You sit down across from her.
> Order coffee
    June: Good choice.
    [set Courage +1]
> Order tea
    June: Fancy.
    -> The walk home
[hide June]

# The walk home
[background Street at night]
June: Thanks for tonight.
```

This makes two scenes, **The cafe** and **The walk home**. The cafe has a background, music, June appearing with her smile, two lines, a choice with two answers, and June leaving. Picking tea jumps straight to The walk home.

## How to write each part

### Scenes

A line that starts with `#` starts a new scene, named by the rest of the line: `# The cafe`. Everything until the next `#` belongs to that scene.

Lines before the first `#` go into a scene called **Imported scene**.

### Dialogue and narration

- `June: You came!` is a line spoken by June.
- Any other line is narration: `You sit down across from her.`

Names work the same way as in **[Write Scenes Quickly](guide-fast-writing.html)**: an existing character's name (any capitals), the word Narrator, up to three capitalised words (`Old Man`, `KIT`), or a short name in a language without capitals. A sentence such as `Then he said: go away` stays narration.

Scripts copied from a word processor are tidied for you:
- **bold** or *italic* names work: `**June:** You came!`;
- directions in brackets before the colon are dropped: `June (smiling): You came!` becomes a line by June. If you have a character called *June (child)*, `June (child): Hi!` is said by that one;
- quote marks around a whole line are removed: `June: "You came!"` says *You came!*. With other quote marks inside, all of them stay.

The stars around **bold** words come off, in what's said and in narration: `June: I **really** mean it.` becomes *I really mean it.* Single stars stay, so `*sighs*` is still there. Everything else after the colon stays exactly as you wrote it.

`???: Who are you?` makes a character called *???*. A name of only numbers isn't one, so `12:30. The phone rings.` is narration.

`Player’s Character: Hi!` is a line of the character the player made, if your project has one. Without one, a new character with that name is made, and the preview lists it.

For a line break inside a line, write `[br]`.

### Stage directions (cues)

Put a stage direction on its own line, in square brackets:

| Write | What it does |
| --- | --- |
| `[background Cafe]` | Changes the background to the one called Cafe. `[bg …]` and `[backdrop …]` work too. |
| `[show June]` | Shows June with her first expression. `[enter June]` works too. |
| `[show June smile]` | Shows June with the expression called smile. |
| `[hide June]` | Hides June. `[exit June]` works too. |
| `[music Rainy day]` | Plays the music called Rainy day, on a loop. `[song …]` works too. |
| `[music stop]` | Stops the music. `[stop music]`, `[music off]` and `[music none]` work too. |
| `[sound Door]` | Plays the sound called Door. `[sfx …]` works too. |
| `[wait 1.5]` | Waits 1.5 seconds before going on. `[pause 1.5]` works too. |
| `[wait click]` | Waits until the player clicks. |
| `[wait 3 or click]` | Waits 3 seconds, or less if the player clicks. |
| `[set Courage +1]` | Adds 1 to the variable Courage. |
| `[set Courage -1]` | Takes 1 away from Courage. |
| `[set Courage = 5]` | Sets Courage to 5. |

More about some of them:
- **Names with spaces:** `[show Old Man happy]` finds the character "Old Man" and the expression "happy". Flourish tries the longest name it knows first: your characters, and everyone who speaks in the script. For somebody new who doesn't speak, the first word is the name.
- **Where characters stand:** in each scene, one character stands in the middle; two stand left and right; three stand left, middle and right, in the order they first appear.
- **Backgrounds, characters and music fade** in and out (half a second for pictures, one second for music).
- **Waits** use seconds, between 0.1 and 600. `[wait]` on its own waits one second.
- **Variables** can hold numbers (`[set Gold = 50]`), yes or no (`[set MetJune = true]`) or words (`[set Route = "June"]`). A new variable takes its type from the first value it's given. If a new variable has a dash in its name, put a space before the sign: `[set Self-esteem +1]`.
- Names are matched without caring about capitals. A sound called `Door.ogg` in your project matches `[sound Door]`.

### Choices

A line that starts with `>` is one answer of a choice. Put the lines for that answer under it, **indented** with spaces or a tab:

```
June: Coffee or tea?
> Coffee
    June: Good choice.
    [set Courage +1]
> Tea
    June: Fancy.
Either way, the drinks arrive.
```

Answers next to each other make one choice. The first line that isn't indented (here, *Either way, the drinks arrive.*) comes after the choice, whichever answer was picked.

You can put anything under an answer: lines, stage directions, jumps, even another choice (indent it further).

Two choices right after each other? Put `[next choice]` on a line between them.

An answer that should only show sometimes gets its condition at the end: `> Open the door [if Has key is yes]`.

### Lines that only play sometimes

```
[if Courage is at least 5]
June: You did it!
[otherwise if Courage is at least 2]
June: Nice try.
[otherwise]
June: Maybe tomorrow.
[end if]
```

This makes a **Branch** with the same three parts. You only need the parts you want, but always end with `[end if]`. (If you indent the lines under each part, `[end if]` can be left out.)

Write a condition as the variable's name, then one of these, then the value:
- for numbers: `is`, `is not`, `is more than`, `is less than`, `is at least`, `is at most` (or `=`, `>`, `<`, `>=`, `<=`);
- for yes or no: `is yes`, `is no`;
- for words: `is`, `is not`, `contains`, `starts with`. Words with *and* or *or* in them need quote marks: `[if Place is "bar and grill"]`.

Join several with `and` or `or`: `[if Courage is at least 5 and Has key is yes]`. The variable has to be in your project, or in a `[set …]` somewhere in the script.

### Jumping to another scene

`-> Scene name` jumps to that scene. `→` and `=>` work too. The scene can be one from the same script (even one further down) or one already in your project.

When **every** answer of a choice is only a jump, each answer jumps straight to its scene:

```
> Go home
    -> The walk home
> Stay
    -> Closing time
```

## Check what it makes

As soon as you paste or open a script, the right side of the window shows what it makes:

- **Scenes: 2 · lines: 5 · choices: 1** and the scenes' names.
- **New characters (no art yet):** names in the script that aren't characters yet.
- **New faces (no art yet):** expressions in `[show …]` that the character doesn't have yet.
- **New backgrounds (a stand-in picture for now):** backgrounds your project doesn't have yet. Each gets a plain picture showing its name and "needs a picture", so you can play the scene right away.
- **New music and sounds (add their files later):** sounds your project doesn't have yet.
- **New variables:** variables from `[set …]` that don't exist yet.
- **Lines it couldn't use, left out:** each with its line number and why:
  - *no scene with that name*: a jump to a scene that isn't in the script or the project;
  - *a choice option with no text*: a `>` with nothing after it;
  - *not a cue Flourish knows*: something in square brackets that isn't one of the stage directions above, like `[camera pan]`;
  - *add this again by hand*: something the export wrote with a star, like `[* Shake Screen]`, because a script can't hold it.
- **Check these conditions:**
  - *set this condition again*: an `[if …]` that couldn't be read. The Branch or answer is made anyway, without its condition, so open it and set the condition;
  - *there's no [end if] for it*: the lines were kept, but nobody can tell where the `[if …]` should end.

Fix the script in the box (or in your document, then open it again) until the list looks right, then click **Import**.

You can close the window at any time. Your text is still there when you open it again, until you import it or close Flourish.

### When your story would run on

New scenes go at the end of your scene list. If your last scene simply stops, the story would now go on with the first new scene. The window says so: *After “The end”, the story goes on with the new scenes.*

If you don't want that, tick **End the story after “The end”**. That puts an empty **Credit Roll** at the end of that scene that goes to the title screen, just as the story ended before.

## What importing does

- **It only adds.** Your scenes stay as they are (only the tick described above puts something in your last scene). If a scene name is taken, the new scene gets "(2)" after its name.
- **Things you already have are used.** A background, character, expression, sound or variable with the same name (any capitals) is used instead of making a new one.
- **Missing things are made for you**, as listed in the preview: characters and faces without pictures, backgrounds with a stand-in picture, and music and sounds without a file.
- **One Undo takes everything back:** the scenes and everything new that came with them.

### How choices become commands

A choice whose answers have lines under them becomes:
1. a **Choice** command whose answers each set a variable called **Choice picked** (to A, B, C…);
2. right after it, a **Branch** with one part per answer (If, Otherwise if… and Otherwise) that runs that answer's lines.

All imported choices share the one Choice picked variable. You can rename it, or replace these with your own variables later. A choice whose answers only jump becomes a Choice command whose answers jump.

## After importing

1. **Add the real pictures.** In the **Assets** tab, click **Replace** on each stand-in background and pick your picture; the scenes keep using it. In the **Characters** tab, add pictures to new characters and their faces.
2. **Add sound files.** In the **Assets** tab, click **Replace** on each new music track and sound and pick its file.
3. **Play it.** The scenes work right away, stand-ins and all, so you can test the flow before the art is ready.
4. **Polish.** Every imported line is a normal command: add effects, change positions, add transitions, and so on.

## Word documents

Flourish reads the text of a `.docx` file:
- paragraphs with the styles **Heading 1**, **Heading 2**, **Heading 3** or **Title** become scenes, just like `#`, in every language of Word. Your own styles count too when they're based on one of these;
- indented paragraphs and bulleted or numbered lists count as indented lines, so answers' lines can be indented the normal Word way.

**Tables** are read too. In a table with two columns, a name on the left and what they say on the right, each row becomes a line of that character. A first row that only says something like *Character* and *Line* is skipped. Other tables are read cell by cell, one line each. That's also how a table with places or pictures on the left is read, when the right side already says who speaks (*Kitchen* and *June: Hi.*). A cast list would become lines of your story too, also one with two columns, so take it out first.

Pictures and comments in the document are ignored.

## Export and import again

**[Export the Script](guide-script-export.html)** writes your scenes in this same format. You can export, edit the script in Word, and import it again as new scenes. Everything a script can't describe comes out with a star, like `[* Shake Screen]`, and is listed as a line it couldn't use when imported again.

## Troubleshooting

**A character became narration, or narration became a character.**
Check the name before the colon. Use the character's exact name, or start it with a capital letter. A line like `Note: buy milk` reads as a speaker called Note; write it without the colon if it's narration.

**The lines under an answer ended up after the choice.**
They need to be indented further than the `>` line. In Word, use the indent button or a list. Mixed tabs and spaces are fine: a tab counts as four spaces.

**A jump is listed as "no scene with that name".**
The name after `->` must match a scene's name in the script (after its `#`) or in your project. Capitals don't matter, but spelling and spaces do.

**`[camera pan]` is listed as "not a cue Flourish knows".**
Only the stage directions in the table above are read. Leave other notes in the script; they're left out. Add those effects by hand after importing.

**I imported twice by mistake.**
The second import made scenes with "(2)" in their names. Press **Ctrl+Z** once to take the last import back, or delete those scenes.
