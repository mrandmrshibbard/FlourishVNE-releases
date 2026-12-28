# Export the Script

Turn your scenes into a document: a full script you can edit and import again, a clean list of lines for a proofreader, or every character's lines for voice actors. Save it as a Word document, Markdown or plain text.

Exporting never changes your project.

## Open the export window

1. Open the **Scenes** tab.
2. In the Scenes panel, click **Script ▾**, then **Export the script…**.
3. The **Export the script** window opens.

## Choose what to export

### Which scenes

Under **Scenes**, tick the scenes you want. Two shortcuts sit next to the word Scenes:
- **All** ticks every scene (they're exported in the order of the Scenes panel);
- **Only the open scene** ticks just the scene you're working on.

### What kind of document

| Kind | What's in it | Good for |
| --- | --- | --- |
| **The script** | Lines, choices and stage directions, written so you can edit it and import it again. | Editing in Word, sharing the whole story, backups you can read. |
| **Just the lines** | What's said and the choices. No stage directions. | Proofreaders and editors. |
| **Lines by character** | Every spoken line grouped by character, with its scene and line number. With all scenes ticked, also the lines of common events, the phone, buttons and screens. | Voice actors and casting. |

With **Just the lines**, tick **Number the lines** to put *line 1*, *line 2*… in front of each line, counted per scene. It's handy when someone sends you notes ("Rooftop, line 12 has a typo"). Lines by character always shows the scene and line number. The script isn't numbered, so it can be imported again.

### File type

- **Word (.docx)**: opens in Word, Google Docs, LibreOffice and Pages. Scenes are headings, names are bold, and lines under a choice's answers are indented.
- **Markdown (.md)**: plain text with `#` headings, an empty line between the lines and the answers as a list, for writing tools that read Markdown. It can be imported again too.
- **Text (.txt)**: plain text that opens anywhere.

The right side of the window shows **The start of it:** a preview of the first lines, so you can check before saving.

Click **Save…**, choose where to save the file, and you'll see **Saved.**

## What each kind looks like

### The script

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
```

This is the same format **[Import a Script](guide-script-import.html)** reads:
- `# Name` for each scene;
- `June: text` for dialogue and plain lines for narration;
- stage directions in brackets: backgrounds, characters showing and hiding, music, sounds, waits and variable changes;
- choices as `>` answers with their lines indented under them, and `->` for jumps.

Some things are written in a special way:
- **Branches** are written as `[if Affection is at least 5]`, `[otherwise if …]`, `[otherwise]` and `[end if]`. Importing makes a Branch of them again.
- **A choice with a Branch right after it** that has one part for each answer is written as answers with their lines under them, just as you'd write it in a script.
- **Conditions on a line or command** are written around it: `[if Has key is on]`, the line, `[end if]`. **On an answer** they stand at its end: `> Open the door [if Has key is on]`.
- **Words with *and* or *or* in them** get quote marks in a condition: `[if Place is "bar and grill"]`. Without them it could be two conditions.
- **Two choices right after each other** have `[next choice]` between them.
- **An answer that's only a picture** goes by the picture's name: `> (Old map)`.
- **Line breaks** in a line are written as `[br]`.
- **Lines of the character the player made** are written as `Player’s Character: …`.
- **Two characters with the same name** are written as `June` and `June (2)`, so their lines don't get mixed up.
- **Narration that looks like something else**, such as *Note: the door is locked* or *#NoFilter*, gets a name in front: `Narrator: Note: the door is locked`. That way it stays narration if you import the script again.

**A star means: a script can't hold this.** Screen effects, pictures, mini games, timers, labels and everything else without a form of its own are written with a star and their name, so the reader knows something happens there:

```
[* Shake Screen]
[* Show Image: Old map, if Has key is on]
[* Set Variable: Luck]
```

The last one is a variable that gets a random or calculated value. What an answer does besides jumping and setting a variable is written the same way. Importing lists every line with a star, so you know what to add again.

Sometimes the star stands above a line that does come back, and names the part that doesn't. `[* Play Sound Effect: Rain, on a loop]` above `[sound Rain]` means: the sound comes back, so tick its loop again.

A line starting with `[*if` is a condition that can't be read back for certain. Importing asks you to set it again.

**Not in the script:** where characters stand, their poses, movement and effects, fades, text effects on part of a line, voices, volume, thought bubbles, lines that go on by themselves or add to the line before, and how boxes and buttons look. The window reminds you.

### Just the lines

```
The cafe
June: You came!
You sit down across from her.
> Order coffee
June: Good choice.
> Order tea
June: Fancy.
```

Only what players read: scene names, lines and the choices' answers. Codes such as `[pause 1]` or `[shake]` are left out.

Lines in buttons, screens, common events and the phone aren't in it. **Lines by character** has the ones a character says.

### Lines by character

```
June (3)
The cafe, line 1: You came!
The cafe, line 3: Good choice.
The cafe, line 4: Fancy.
```

One section per character, in the order they first speak, with how many lines they have. Each line shows its scene and line number. Narration isn't included, since nobody voices it as a character.

With all scenes ticked, more headings follow under each character's scenes:
- **Common events:** what they say there;
- **Phone:** what they say when the player calls them from the phone's contacts. Text messages are only in it when they have a voice;
- **Buttons, screens and more:** what they say when a button, item or hot spot is clicked.

Calls, buttons and timers that belong to a scene stand with that scene: *The cafe, Show Button: Hey!*

## Edit in Word and bring it back

1. Export **The script** as **Word (.docx)**.
2. Edit it in Word: rewrite lines, add new ones, add choices. Keep scene names as headings (Heading 1) and indent answers' lines.
3. In Flourish, click **Script ▾ → Import a script…** and open the file.
4. Check the preview, then click **Import**.

Importing **adds new scenes**; it doesn't replace the old ones. Scenes with names that are taken get "(2)". Compare the two versions, then delete the scenes you don't need. Lines with a star, like `[* Shake Screen]`, are listed as lines it couldn't use, so add those again by hand in the new scenes. Positions, poses and effects aren't in a script, so set them again too.

If you only export some of your scenes, the last line of a scene may be a jump you didn't write, like `-> The walk home`. It's there so the story still goes on in the right place.

## Tips

- **For a proofreader:** Just the lines, numbered, as Word. They can use Word's comments and tracked changes, and their notes point at line numbers you can find.
- **For voice actors:** Lines by character as Word. Send each actor their section.
- **For yourself:** export the whole script now and then. It's an easy-to-read copy of your story. For going back to older versions of the project itself, see **[Version History](guide-version-history.html)**.

## Troubleshooting

**A line is missing from Lines by character.**
That line is narration (no speaker). Lines by character only lists lines spoken by characters. If it's in a common event, on a button or on the phone, tick **All** scenes.

**The export has `[* Shake Screen]` and other names with a star.**
Those are things a script can't describe. They show where something happens. They're only in The script, not in Just the lines.

**Word says the file is from an unknown source.**
Click **Enable Editing**. The file is a normal Word document made by Flourish.
