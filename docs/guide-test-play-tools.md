# Test-Play Tools

When you test your game in the editor, a few buttons in the top-left corner of the game help you check it quickly: see and change your variables, see where you are, jump anywhere, skip ahead to the next choice, find out why a route did or didn't unlock, and check your keys and movements.

These tools are only in the editor. They never appear in your built game.

## Start a test

- Click **Play** at the top of the editor to play from the beginning, or
- in a scene's command list, point at a command and click its green **▶** to **test from this command**.

When you test from a command, Flourish sets up what you'd see at that point (the background, characters and music from earlier in the scene), but it doesn't replay earlier choices or variable changes. Use the **Variables** tool below to set the values you need, for example Affection 50, before carrying on.

The tools sit in the top-left corner of the game while it plays:
**Variables · Location · Go to · Why? · Skip to next choice**

If your project has keys or movements of its own, there is one more: **Check controls**.

Click a button to open its panel; click it again to close it.

## Variables: see and change values

**Variables** lists every variable in your project with its value right now. The list updates as the story changes them.

- **Type a new value:** click a value, type the new one and press **Enter**. Numbers stay within the limits you set for that variable (its lowest and highest values). Text variables take any text.
- **−** and **＋** take 1 away or add 1 straight away (within the variable's limits).
- **Flip** switches a yes/no variable. If you gave a yes/no variable its own words (like *Met* / *Not met*), those words are shown.
- **Find a variable** at the top narrows a long list as you type.

Changing a value works just as if the story had changed it: conditions, meters, Watchers and text that shows the variable all react.

**Examples:**
- To test the good ending, set Affection to 50 just before the final choice.
- To test the shop, give yourself 999 Gold.
- To test a scene that needs a key item, flip *HasKey* to yes.

## Location: where am I?

**Location** shows:
- **Scene:** the scene that's playing, and which **step** it's on (for example *step 12 of 40*, counting its commands);
- **Screens:** any menus open on top of the game;
- **On top of the story:** screens shown during the story, like a HUD or a phone.

Before the game starts (on the title screen), it says **Nothing playing yet.**

Use it to find the command that's running when something looks wrong: open the scene and count down to that step.

## Go to: jump anywhere

**Go to** lists every scene, and the labels inside each scene (shown with 🏷). Click one to jump straight there.

- Type in **Find a scene or label** to narrow the list.
- **Your variables stay as they are** when you jump. Set them first with Variables if the scene needs them.
- Go to only works once the game has started. On the title screen it says **Start the game first, then jump anywhere.**

## Skip to next choice

**Skip to next choice** runs through the story quickly until it reaches the next **choice** or **text input** (a box where the player types something). The button says **Skipping…** while it runs. Click it again to stop early.

It skips across scenes and through lines you haven't read yet, even when your game's settings only let players skip text they've already read. That setting still applies to players; this button is only for you.

## Why?: find out why a route did or didn't unlock

**Why?** lists the last conditions the story checked, newest first, with the values they read and what they decided. It keeps the last 40.

Each entry shows:
- where it was checked: a Branch (for example **Branch "Best ending"**), an **Otherwise if** or **Otherwise** part of a Branch, or any other command with conditions;
- the conditions in words, like *Affection is at least 50*;
- the values they read at that moment, like *Affection = 32*;
- the answer: **Yes** (the part ran) or **No** (it was skipped).

For example:

> **Branch "Best ending"** · Affection is at least 50 → **No** (Affection = 32)

That tells you exactly why the best ending didn't play: Affection was 32, not 50. Look for the Set Variable commands that should have raised it.

Before the story checks anything, it says **No conditions checked yet. They show here as the story checks them.**

## Check controls: why a key does nothing

**Check controls** lists the keys and movements you made in **Player controls**, with the scene or screen they belong to and what they do. It says for each one whether it works right now, and if not, why: for example its conditions aren't met, another control uses the same key, or its scene isn't open.

Click **Show in editor** to leave the game and open that control's settings.

The button only shows when your project has keys or movements.

## A test routine that saves time

1. Click **▶** on the command just before the part you're testing.
2. Open **Variables** and set the values that part needs.
3. Play through. If something doesn't happen, open **Why?** to see which condition said No, and what it read.
4. Fix the condition or the variable change, then repeat. Use **Go to** to jump back to the scene without starting over.
5. When you need to get through a long stretch, click **Skip to next choice**.

## Troubleshooting

**The tools aren't there.**
They show while you test in the editor. Make sure the game is playing in the editor's preview; built games never have them.

**Go to says "Start the game first".**
Start a new game from your title screen (or use ▶ on a command), then try again.

**Check controls isn't there.**
It shows once a scene, a screen or the whole game has a key or a movement in its Player controls.

**I set a variable but nothing changed.**
Things that already happened don't run again. For example, a Branch that already ran won't re-check. Set the value before the story reaches the part that checks it, or use Go to to play that part again.

**Why? is empty after a Branch.**
The list fills as the story checks conditions. If it's still empty, the Branch hasn't been reached yet. Check Location to see where the story is.
