# Write Scenes Quickly

Type a scene the way you would in a document: one line after another, without adding each Dialogue command by hand. Flourish turns every line you type into a Dialogue command, spoken by the character you name.

This guide covers the **Type a line…** box, choosing who speaks, making new characters as you write, and pasting many lines at once. If your whole story is already written somewhere else, see **[Import a Script](guide-script-import.html)** instead.

## Where to find it

1. Open the **Scenes** tab and select a scene in the Scenes panel.
2. Look under the scene's list of commands. There's a box that says **Type a line… (June: Hi there.)**.
3. To the left of the box is a list called **Who speaks**. It shows who will say the next line.

Under the box, a short line reminds you how it works: **Enter adds it · Tab changes who speaks · paste several lines at once**. It also tells you where the next line will go, for example **Adds at the end of the scene**.

## Type your first lines

Try this in an empty scene:

1. Click the **Type a line…** box.
2. Type `June: Hi there.` and press **Enter**.
   A Dialogue command appears in the list: June says "Hi there." The box empties and stays ready.
3. Type `Did you bring the map?` (no name this time) and press **Enter**.
   June says this line too. The speaker stays the same until you change it.
4. Type `Kit: Of course I did.` and press **Enter**.
   Now Kit speaks, and Kit stays the speaker for the next line.
5. Type `Narrator: The rain stops.` and press **Enter**.
   This line has no speaker: it's narration.

Each line is a normal Dialogue command. Click it to change its text, voice, effects or anything else in the side panel, exactly as if you had added it the usual way.

## Choose who speaks

There are three ways to change the speaker:

- **Type a name before a colon**, like `Kit: Hello.` Capitals don't matter for characters you already have: `kit: hello` is Kit too. The full-width colon `：` works as well, for Japanese and Chinese.
- **Press Tab** in the box. Each press moves to the next speaker: the narrator, then each character who already speaks in this scene. In a scene where nobody speaks yet, Tab goes through all your characters.
- **Pick from the Who speaks list** next to the box. It lists the narrator and every character.

To write narration, type `Narrator:` before the line, pick **Narrator** in the list, or press Tab until the list shows the narrator. The word Narrator works in several languages, for example Narrador, Erzähler and Narrateur.

### What counts as a name

Flourish only treats the words before a colon as a name when they look like one. That way, a sentence such as "Then he said: go away" stays a normal line.

The words before the colon count as a name when they are:
- the name of a character you already have (any capitals), or the word Narrator;
- up to three words that each start with a capital letter, like `June`, `Old Man` or `KIT`;
- in a language without capitals (Japanese, Chinese and so on), up to 12 characters with no spaces.

`???` counts as a name too, and so does an emoji. Numbers alone don't. Everything else stays part of the line. For example, `the time: 10pm`, `12:30. The phone rings.` and `See https://example.com` are narration, not speakers.

## Make new characters as you write

When you type a name that isn't a character yet, Flourish asks before doing anything:

> **"Rae" isn't a character yet.**
> **Make a new character** · **Keep it as narration**

- **Make a new character** adds Rae to your Characters tab and adds the line, spoken by Rae. The new character has no pictures yet. Add them later in the **Characters** tab; the lines already know who speaks them.
- **Keep it as narration** adds the whole line, name and all, as narration. Use this when the "name" was really the start of a sentence.

Nothing is added until you choose.

## Choose where lines go

New lines go **after the selected command**. With nothing selected, they go **at the end of the scene**. The line under the box always says which: **Adds after line 4** or **Adds at the end of the scene**.

To write in the middle of a scene, click the command your new lines should follow, then type. Each new line becomes the selected command, so the next line goes right after it and your lines stay in order.

## Paste many lines at once

You can paste a whole conversation, from a document, a chat or a notes app.

1. Copy the lines. For example:

   ```
   June: You came!
   You sit down across from her.
   Rae: Is this seat free?
   June: For you? Always.
   ```

2. Click the **Type a line…** box and paste (**Ctrl+V**).
3. A preview opens: **Add these 4 lines?** It lists every line with who says it. Lines without a name are narration, and empty lines are left out.
4. If some names aren't characters yet, they're listed under **These names aren't characters yet. Ticked ones become new characters; the rest stay as narration.** Untick any that aren't really names.
5. Click **Add 4 lines** (or **Cancel**).

If you already typed something in the box, it's joined with the first pasted line, as in any document: type `June: `, paste, and June says the first line.

All the lines go in at once, after the selected command or at the end of the scene. **One Undo removes the whole paste**, so you can try it without worry.

## Paste into a Dialogue's text

If you paste several lines into the text of a Dialogue command in the side panel, Flourish notices and asks:

> **That's 3 lines. Make them separate lines?**
> **Make 3 lines** · **Keep as one**

**Make 3 lines** turns them into separate Dialogue commands, reading names the same way as the box. If the Dialogue you pasted into was empty (or still said "New dialogue..."), the new lines take its place. **Keep as one** leaves all the text in that one Dialogue, line breaks included.

## Undo and changing your mind

- Each typed line is one step: **Ctrl+Z** removes the last line you added.
- A paste of many lines is also one step: one **Ctrl+Z** removes all of them.
- New characters made while writing are part of the same step, so Undo removes them as well.

## Tips

- **Write first, stage later.** Type the whole conversation, then go back and add backgrounds, Show Character commands, music and choices between the lines.
- **Keep your hands on the keyboard.** Enter adds a line and Tab changes who speaks, so you rarely need the mouse.
- **Use exact names.** "June" and "June Park" are different characters. If a character's name in the Characters tab is "June Park", type `June Park:`, or rename the character first.
- **Bigger pieces of writing?** If a whole scene or story is in a document, with choices and stage directions, use **[Import a Script](guide-script-import.html)**. It reads the same `Name: line` style plus backgrounds, music and choices.

## Troubleshooting

**My line became narration, with the name in the text.**
The name didn't look like a name: for example it starts with a small letter, or has more than three words. Use a character's exact name, start it with a capital letter, or pick the speaker from the Who speaks list and type the line without a name.

**A sentence with a colon was read as a new name.**
When Flourish asks, choose **Keep it as narration**. When pasting, untick that name in the preview.

**The new line appeared in the wrong place.**
Lines go after the selected command. Click the command they should follow and type again. To add at the end instead, click the command list (not the box) and press **Escape** to clear the selection. Undo removes the misplaced line.

**I pasted and nothing was asked.**
A single line is pasted into the box like any text; press **Enter** to add it. The preview only opens for two or more lines.
