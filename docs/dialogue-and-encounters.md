# Dialogue Effects and Clickable Characters

Make a door explain why it is locked, combine text effects, and give a visiting character a chance to appear. These tools use visual controls; no scripts are needed.

## Open the practice project

This walkthrough uses **The Courtyard** as its example. The practice project is separate from the app and is not included in the installation.

If you have a copy, use **Open Project**, then **Save As** to keep your own practice copy. Otherwise, follow the setup steps below in a new project.

With the practice project open, try these steps in **Test Play**:

1. Click **Try door**. Read the hint, then click the dialogue to finish it.
2. Click **Take brass key** and finish that line. The key button disappears.
3. Click **Try door** again to open it.
4. Use **Walk away**, then **Visit courtyard**, for a new chance to meet Mara. A visit can legitimately have no merchant.
5. When Mara appears, click her to run **Talk to Mara**.
6. Use **Save checkpoint** and **Load checkpoint** to try returning to a conversation or an empty visit. These use slot 1 in this sample.

**Hint screen** demonstrates dialogue over a screen that pauses the scene. **Back to courtyard** closes that screen. The editor's **Exit preview** leaves Test Play.

![The example's locked-door dialogue and visiting merchant](examples/dialogue-encounter-play.png)

## Find the example's parts

| Editor area | What to select | What it teaches |
|---|---|---|
| Scenes | Courtyard → Show Character | A 30% encounter with an attached click area |
| Characters | Mara | A Base layer plus a separate Coat layer; dialogue and name effects |
| Events (Common Events) | Talk to Mara | A conversation that returns to the waiting story |
| UI → Screens | Courtyard controls → Try door | Display Dialogue, conditions and actions that run in order |
| UI → Screens | Hint screen → Read a hint | Dialogue above a paused scene |
| Variables | Key found; Hints finished; Conversations finished | Puzzle state and writes made after reading |

The final **Wait** command keeps each practice scene open.

## Make the locked-door hint

1. Select a button or hot spot and open its action list.
2. Add **Display Dialogue**. If the editor asks to run the whole list in order, review the list and enable that option.
3. Leave the speaker empty for a narrator, or choose a character. Write “The door is locked. Find the brass key nearby.”
4. In **Effects**, choose **Custom effects**. Add **Wave** and **Rainbow**, then **Apply**.
5. Highlight **locked** in the text and choose **Selected text effects**. Add **Shake**, choose **Add to line effects**, and **Apply**.
6. Add **Set Variable** after the dialogue if you want to remember that the player read the hint. It runs after the line finishes.
7. Apply the action draft and try the button in Test Play.

The sample gives the hint a **Key found → is off** condition. The action that opens the door has **Key found → is on**. Add another Display Dialogue action for another line.

The small text preview checks appearance. Test Play checks conditions, voices, waiting and the rest of the action list. **Cancel** leaves the project unchanged; **Undo** reverses an applied edit.

![Combined text effects in the editor](examples/dialogue-effects-editor.png)

## Choose which text gets effects

| Choice | Result |
|---|---|
| Use character effects | Follows the speaker's default dialogue effects |
| Custom effects | Gives this line its own combination |
| No line effect | Removes the whole-line effect; selected words can still have effects |
| Selected text → Add to line effects | Combines the selection's effects with the line's effects |
| Selected text → Replace line effects | Uses only the selection's effects on those words |

For character defaults, open **Characters → Dialogue & Voice**. The classic view uses **Style**. **Dialogue text** and **Name** are separate. Choosing a speaker identifies who is talking; it does not place their sprite.

Keep effects gentle and check **Preview motion**. Players can reduce or disable animated motion. Existing effects and inline tags keep their behavior until you edit them. The [text-effects workflow](feature-workflows.html#20-dialogue-text-effects) covers limits, selected words and translations.

## Make a 30% clickable merchant

1. Set up a character with an expression and the artwork you want. See [Layers, Expressions and Poses](character-poses-and-expressions.html).
2. Open **Events (Common Events)**. Create **Talk to merchant**, use the **Called** trigger, leave it enabled, and add a Dialogue command.
3. Near the beginning of the room scene, add **Show Character**. Select the character, expression and pose. Set its position, size and transition.
4. Open **Chance & On click**. Expand **Chance to appear**, enable its checkbox, set **Chance** to **30%**, and set **Try again** to **Once per scene visit**.
5. Enable **On click** and choose **Talk to merchant**. Fill in event inputs if the event has any.
6. Set a clear **Click label**, such as “Talk to merchant.” Use **Edit click area** to fit the drawing. The area moves, turns and disappears with the character.
7. Use **Try encounter** to check the setup, then exit the preview and **Apply** the draft.
8. Test the complete scene. Leave for another scene and return to try another visit.

![Chance and click controls in the editor](examples/character-encounter-editor.png)

To place a character after a button, key or other interaction, choose **Show Character** in that interaction's action list. Review **Run in order**, choose the same appearance and optional chance/click settings, then Apply. **Hide Character** removes them. Screen actions place characters in the active story scene; they do not create a separate screen-owned sprite or spawn into a title menu.

One character has one main sprite in a scene. Showing that character again updates it. **Keep if already shown** leaves an existing sprite alone and does not use a chance attempt. Use separate characters if you need separate simultaneous sprites.

## Understand chance and retry

| Situation | Result |
|---|---|
| Chance disabled | The eligible Show runs normally |
| 0% / 100% | Never / always succeeds when eligible |
| Once per scene visit | This Show tries once during that visit, including a miss |
| Every activation | Each new eligible run tries again; a redraw is not a new run |
| Conditions are false | No attempt is used |
| The character appeared, then was hidden | The same once-per-visit Show does not give another chance |
| Leave the scene and return | Starts a new visit and a new attempt |
| Another Show command or action | Has its own attempt; it does not share the first Show's result |

30% is a chance each time, not a promise of exactly three appearances in ten visits. A failed Show does not remove a character already on stage. A character being placed or removed cannot be clicked mid-transition.

In **Try encounter**, **Show character** shows the chosen look without rolling. **Try chance** uses the chosen chance and frequency. **New visit** clears the previous visit; **Reset** clears the sample's trial state. **Show click area** reveals the attached area. This copied sample does not change your project's variables or playthrough saves. The ordinary placement preview always shows the character so you can edit it.

## Save and return safely

Saves keep dialogue progress, waiting actions, encounter results and in-progress entrances/exits. A saved miss stays missed. Loading a conversation resumes its original return point rather than calling it twice. Rewind restores the earlier encounter state.

A screen set to restart on load cancels its unfinished interaction rather than resuming it. Save options (permanent progress and the save picture) are in **Settings → General → Player defaults → Player saves**.

Use **Save Project** for authoring changes. Use an in-game save for play progress. Rebuild the game after editing; an older export keeps its older content and engine.

## When something looks wrong

| What you see | What to check |
|---|---|
| No merchant this visit | A 30% miss is normal. Use Try encounter → Show character to inspect the art. |
| Try chance keeps doing nothing | Once per scene visit has already tried. Use New visit or leave and return. |
| The sprite appears but cannot be clicked | Enable On click, choose an enabled event with commands, wait for its entrance, and check for a covering screen. |
| Clicks do not match the artwork | Use Edit click area. Transparent margins are still part of the image bounds. |
| A pose has no visible difference | A pose needs different art or layout; its name alone does not create a new look. |
| A hint blocks later actions | Display Dialogue waits for reading. Click to reveal the rest, then click to finish the line. |
| Loading changes the chance result | Check the screen's restart setting. |
| Controls are missing | Use a build that includes these tools; older releases cannot author or render them. |

The example and these instructions use English labels. Editor controls are translated into all eleven included languages. This guide does not add automatic translation of your game's authored dialogue.

General screen text animation, speech bubbles, action-created choices, screen-owned characters, weighted encounter tables and multiple copies of one character are separate features, not part of these tools.
