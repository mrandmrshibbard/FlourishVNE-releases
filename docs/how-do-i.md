# How do I…?

Short recipes for things people often ask about. Each one uses tools already in Flourish.

## Write a scene quickly

Under a scene's commands there's a **Type a line…** box.
- Type `June: Hi there.` and press **Enter**: it becomes a line spoken by June. The box stays ready for the next line, and June keeps talking until you type another name.
- **Tab** changes who speaks (the narrator, then the characters already in the scene). You can also pick anyone from the list next to the box.
- A name that isn't a character yet asks first: **Make a new character**, or **Keep it as narration**.
- **Paste several lines at once**, from a document or chat: you see them all first, with who says what. Lines without a name are narration. New names are ticked to become characters; untick any that aren't really names.

Lines go in after the selected command, or at the end of the scene. Pasting several lines into a Dialogue's text offers the same thing.

## Import a script you've already written

In the Scenes panel, click **Script → Import a script…**. Paste your script, or open a `.txt`, `.md` or `.docx` file. Write it like this:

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

- `# Name` starts a scene. `June: text` is a line June says; any other line is narration.
- In brackets: `[background …]`, `[show June smile]` (a name, then a face), `[hide June]`, `[music …]`, `[music stop]`, `[sound …]`, `[wait 1.5]` (seconds), `[set Courage +1]` (or `-1`, or `= 5`).
- `> text` is a choice option. Indent its lines under it (spaces or a tab). `-> Scene name` jumps to that scene, even one later in the script.
- `[if Courage is at least 5]` … `[otherwise]` … `[end if]`: lines that only play when that's true. Put `[if …]` at the end of an answer to show that answer only then.

Before anything is added you see what it makes: the scenes, and any new characters, faces, backgrounds, music and variables. Lines it couldn't use are listed with their line numbers. Importing only adds; one Undo takes it all back.

Anything your project doesn't have yet is made for you: characters and faces without art, backgrounds with a stand-in picture that shows their name, and music and sounds without files. Add the real files later in **Assets** and **Characters**. Choices with lines under them use one variable, *Choice picked*, and a Branch.

## Export your script for a proofreader or voice actors

In the Scenes panel, click **Script → Export the script…**, pick the scenes (all of them to start), and choose:
- **The script**: lines, choices and stage directions in the same format Import reads, so you can edit it in Word and import it again;
- **Just the lines**: what's said and the choices, for proofreading;
- **Lines by character**: every spoken line grouped by character, with its scene and line number, for voice actors.

Save it as a Word document, Markdown or plain text. Commands a script can't describe (screen effects, mini games and so on) are written with a star, like `[* Shake Screen]`, and importing again lists them as lines it couldn't use.

## Go back to an older version of your project

Flourish keeps a version every time you save: the last 10 saves, plus one a day for the last 14 days. Open **Tools → History (older versions)** to see them, newest first, each with what changed ("Scenes: 2 changed, 1 new").
- **Save as a copy…** saves that version as a separate project file, so you can open it from the Project Hub and look, while your project stays as it is.
- **Restore** puts that version in place of your project (it asks first). If you change your mind, one **Undo** takes it back.

Pictures and sounds aren't copied for each version, so history takes very little room. Removing a project's media in the Project Hub's Storage view deletes its history too. Flourish tells you before it does.

## Rename a word everywhere (find and replace)

Renamed a character or a town? Click **Find in project** (above the editor), then **Replace…**.
1. Type what to find and what to put instead.
2. Tick **Whole words only** so "Al" doesn't change "Also", and **Match capitals** if the capitals matter.
3. Every place it appears is listed with a preview. Untick any place you want to keep, then click **Replace ticked**.

It changes the text players read: dialogue, choices, phone texts, character names, items and menus. Text codes like `[pause 1]` and text effects stay as they are. One **Ctrl+Z** puts everything back.

## See how many words your story has

**Tools → Word count** shows the words in your story (its scenes and common events), the dialogue lines, and about how long it takes to read. Words in menus, items and names are counted on their own line. Switch between **By scene** and **By speaker** to see who talks most and which scenes are longest. Click a scene's name to open it.

## Leave yourself a note on a line

Select any command and open **📝 Note** at the bottom of its properties. Type a reminder like "make this funnier". The command shows 📝 in the list (point at it to read the note), and **Find in project** finds notes too. Notes stay in your project and are left out of your built game.

## Find out why a route didn't unlock (test-play tools)

While you test-play in the editor, the buttons in the top-left corner help (they're never in your built game):
- **Variables**: every variable's value right now. Click a value to type a new one (set Affection to 50 and carry on), or use −/＋ and Flip.
- **Location**: the scene and step you're on, and the screens showing.
- **Go to**: jump to any scene or label. Your variables stay as they are.
- **Skip to next choice**: runs quickly through the story until the next choice or text box, even across scenes and unread lines.
- **Why?**: the last conditions the story checked, what they read and what they decided, for example "Branch “Best ending”: Affection is at least 50 → No (Affection = 32)".

## Give a random reward, like "2d6 + 20 gold"

1. Add a **Set Variable** command and pick your number variable (for example *Gold*).
2. Choose **Add Random**. Under **How?** pick **Roll dice**: 2 dice, 6 sides, plus 20.
3. The command now reads *Roll 2d6 + 20 and add it to Gold*.

Dice work like real dice: middle totals come up most often (7 is the most common total of two dice). If you want every number equally likely, pick **A number in a range** instead.

**Roll dice** also works with **Random** (set the variable to the roll) and **Subtract Random**, and in a button's *Set Variable* action.

## Let the player roll dice on screen

1. Open the **Mini Games** tab, click **New Mini Game** and pick **Dice roll**.
2. Choose how many dice, how many sides, and a bonus.
3. Pick a **Goal**:
   - **Roll at least a number**: for example 8 or more. A missed roll counts as a mistake and the player rolls again. Tick **One roll decides it** to make a miss lose the game instead, and set what happens then under *Losing*.
   - **Beat the other side's roll**: the game rolls the same dice for the other side.
   - **Just roll**: the roll always counts. Use the total in your story.
4. To use the total later, pick a variable under **Save the total in a variable**.
5. In a scene, add **Show Mini Game** and pick your game.

The dice tumble and land on screen. Six-sided dice show dots; other dice show numbers.

## Branch the story on a roll

- **Win or lose:** give the dice game a goal, then fill in its **When the player wins** and **When the player loses** actions (for example, go to a different scene).
- **Different results for different totals:** use **Just roll** with **Save the total in a variable**. After the Show Mini Game command, use **Conditions** on that variable (for example *Luck ≥ 10*).

## Let the player try a scene again

After a lost mini game:

1. In the **Mini Games** tab, pick your game and open **Losing**. It has the settings you need once the game can be lost.
2. Under *When the player loses*, click **+ Go to a scene** and pick the scene the player is in.
3. Leave **If the player is already there** on **Start it again**. The scene starts over, from its first command.

The same works on a button, a choice or a hot spot, with the **Jump to Scene** action.

- **Your variables and items stay as they are.** To give back lost hearts, put **Set Variable** above it.
- **Only the mini game again, not the scene:** in *Losing*, choose **Let them keep trying**.
- **Don't start it again:** choose **Carry on from here**, and the story just goes on. **Clear the stage, then carry on** also takes away the background and characters.

## Pick a lock

- **Fastest:** **New Mini Game** → **Pick the lock** (under *Or start from a ready-made one*).
- **Your own:** pick the **Lockpick** type. Players move the pick to find the hidden sweet spot, then hold **Turn**. Close to the spot the lock turns part way; forcing it breaks the pick.
- **Number of picks:** set **Allowed mistakes** (under *Losing*). Each broken pick uses one.
- **Make it yours:** the colours, your own lock and pick pictures, sounds, and how forgiving the lock is are all in the stage settings.

## Fishing, cooking and other timing moments

- **Timing meter:** stop a moving needle inside the zone. The ready-made **Go fishing** uses it.
- **Quick taps:** tap, hold or tap fast before time runs out. The ready-made **Cooking rush** uses it.

## Card games, quizzes and codes

- **Blackjack:** get closer to 21 than the dealer.
- **Quiz:** your own questions and answers.
- **Code lock:** a keypad. The code can come from a variable, so it can change with the story.
- **Rock, paper, scissors:** win a number of rounds against the game.

## Triangle and hexagon hot spots (maps and hex grids)

1. Select a **Hot Spot** command, or a hot spot on a screen.
2. Under **Shape**, pick **Triangle**, **Hexagon** or **Hexagon (pointed top)**.
3. Move and resize it like any hot spot. Pick **Drawn shape** and **Draw it** to make your own outline.

For a hex map, make one hexagon hot spot, copy it, and line the copies up edge to edge.

## Move a character or picture with the arrow keys

1. Show the character (or picture) in the scene.
2. Click an empty spot in the scene's command list, so the Properties panel shows the scene's settings. Open **More options** → **Player controls**.
3. Click **Move with keys**, pick the character under **Object**, then choose **WASD**, **Arrow keys** or your own keys. Set the speed and, if you like, an allowed area.

Use **Try controls** to test it right there. The same controls can be set for the whole game (**Settings** → **Player controls**) or for a screen.

## Slide a character, text or picture in and out

1. In **Show Character**, set **Transition** to **Slide** and pick the **Position** where they end up, or drag them there on the canvas.
2. **Start Position** says where they come from. **From the side (automatic)** brings them in from outside the stage. Pick another place to have them come from there, for example **Off-screen right**.
3. To let them leave, add **Hide Character** with **Slide**. **Off to the side (automatic)** takes them off the stage, and **End Position** can name any other place.

Texts, pictures, buttons and items slide too: they come from the nearer side and leave the same way.

To move a character from one place on stage to another, use **Move Character**. If that moved them, Hide Character lets them leave from where they stand now.

## Play a walking animation while a character moves

1. Make the animations first: open the character, then **Animations**. Make a walk cycle, and a stand animation if you like (one frame works as a standing pose).
2. In the scene's **Player controls**, open the character's movement and then **While it moves**.
3. Pick the **Animation while moving** and the **Animation when stopped**.
4. To have it turn around when it walks the other way, set **Turn to face where it walks** to the way your art faces.

The walk animation loops while the character moves and stops when it does, including when it bumps into the edge of its area.

**On a UI screen:**
- **Moving:** a **Character Preview** can move and wander too. Add the movement in the screen's **Player controls**, and the same **While it moves** choices are there.
- **Blinking and idling:** tick **Play its animations** on the Character Preview so it blinks and idles like the character does on the stage. New previews start with it ticked.

## Let a character wander around on its own

1. Show the character in the scene.
2. In the scene's **Player controls**, click **Wander on its own** and pick the character under **Object**.
3. Set how long it **Walks for** and **Rests between walks** (a random time between the shortest and longest), and its speed.
4. Draw an **Allowed area** to keep it in one part of the scene, for example along the floor.
5. Under **While it moves**, pick its walk and stand animations, and turn on **Turn to face where it walks**.

**Left / right** suits most characters. **All directions** lets it roam around a room. Use **Conditions** to let it wander only at certain times.

**Only in some poses:** if the character has poses, untick the ones it shouldn't move in under **Moves in these poses**, for example an egg that stays put until it hatches. Poses you add later start ticked.

**Several movements for one character:** only the movements that are on right now play their walk and stand. A movement is off while its conditions aren't true, or in a pose that's unticked.

## Stop a wandering character, and let it move again

1. Add **Stop or Start Moving** → the character → **Stop moving**. It stays where it is and plays its stand animation.
2. When it should carry on, add **Stop or Start Moving** → **Move again**.

It's a scene command and an action, so buttons, clicks, timers and keys can use it too. It works for characters moved with the keys as well. Saved games remember it, and showing the character again lets it move.

To stop it just while an animation plays, tick **Stop moving while it plays** instead (on the animation, or on **Play Character Animation**).

## A walk that replaces the whole character

If each frame of your walk is a whole picture of the character (for example from a sprite sheet), the standing art would show underneath it. In **Animations**, select the walk and tick **Hide the rest of the character**. While it plays, only the layers it has rows for show. It works for any animation, such as one that swaps in a whole new picture.

## Play animations one after another

Two **Play Character Animation** commands in a row start at the same moment, so the second one replaces the first straight away. Tick **Wait until it ends** on the first one: the next command waits until it has played. It works the same in an On click list and in a Parallel common event. A repeating animation never ends, so nothing waits for it.

**When an animation ends:** in **Animations**, an animation that a command plays and that ends by itself (its **How many times?** is **Once**, **A few times** or **For a while**) has a **When it ends** setting:
- **Go back to normal**: the character returns to its usual look, and its own animations (idle, blinking) play again;
- **Stay on the last frame**: it keeps showing the last frame until another animation plays or it's stopped, for example a character that sits down and stays seated.

New animations start on **Go back to normal**. Animations made before December 2026 start on **Stay on the last frame**, so older games play as before. If a character freezes or disappears after an animation, switch that animation to **Go back to normal**.

## A pet that gets hungry and eats when you click it

Your pet wanders around the scene. Every now and then it stops, shows a little food bubble, and waits. Click it to feed it: it plays an eating animation, you get a reward (like Happiness + 1), and it wanders off again.

**Before you start, you need:**
- the pet as a character, with its body pictures in **Sprite Layers**;
- two bubble pictures: a food bubble and a heart;
- the numbers you want to change, made in the **Variables** tab, for example *Food* and *Happiness* (type: number).

**1. Add the bubble** (open the pet in **Characters**):
1. In **Sprite Layers**, add a layer called **Bubble** and put the food bubble and the heart in it.
2. In **Expressions**, set the **Bubble** layer to **(None)** in the pet's normal expression, so no bubble shows most of the time.

**2. Make four animations:** in the pet's editor, click **Animations**, then **Add animation** for each one. To change a picture partway through, click an empty spot on that layer's row in the timeline ("a frame change") and pick the picture.
- **Walk** and **Stand**, for wandering. Set **How many times?** to **Repeat** for both.
- **Eat**, which plays once, so leave **How many times?** on **Once** and **When it ends** on **Go back to normal** (the heart goes away and the pet's own animations come back). Add chewing frames, and a frame change on the **Bubble** row that shows the heart. Tick **Stop moving while it plays**.
- **Hungry**: add a frame change at the start of the **Bubble** row that shows the food bubble. To make the bubble bob, add a few keys on the Bubble row's **Glide (smooth move)** lane. Then set:
  - **When does it play?** → **Now and then (blinking)**, with **Wait at least (seconds)** 120 and **At most (seconds)** 300 (two to five minutes). The line under the two boxes says how often its turn comes;
  - **How many times?** → **Repeat until clicked** (the bubble keeps bobbing until the pet is clicked);
  - **Chance it plays (%)**, only if it shouldn't happen every time its turn comes (empty = every time);
  - tick **Stop moving while it plays**;
  - **On click** → **Edit…**, then add **Play Character Animation** → the pet → **Eat**, and **Set Variable** for the reward (for example *Happiness* add 1, or *Food* subtract 1). To play another animation after Eat (a happy hop), tick **Wait until it ends** on Eat, then add the second **Play Character Animation**.

**3. Put the pet in the scene:**
1. Add a **Show Character** for the pet. To make it appear only sometimes, use **Chance & On click** → **Chance to appear** on that Show Character.
2. Open the scene's **Settings** (the button above the scene's command list), then **More options** → **Player controls**.
3. Click **Wander on its own** and pick the pet. Under **While it moves**, pick **Walk** and **Stand**.

**4. Try it:** press **Play**. Waiting minutes is slow for testing, so set Hungry's waits to 5 and 10 seconds while you test, then change them back.

**What happens:** the pet wanders until Hungry's turn comes. Then it stands still with its food bubble until you click it. The click plays Eat and gives the reward, and the pet wanders off again when Eat finishes. Clicking only feeds the pet while it's hungry.

**A food bar that runs down instead:** maybe a timer lowers a number like *Food*, and the pet should ask for food the moment it reaches 0. Then let the number decide, not the wait:
- set Hungry's waits to 1 and 2 seconds;
- under **Play only when…**, add *Food* is 0.

**Play only when…** is checked each time Hungry's turn comes, not in between. So with a wait of 100 seconds, the bubble can show up to 100 seconds after the bar runs out. **Chance it plays** doesn't change that: it only decides whether Hungry plays once its turn has come.

**More pets:** a character can only be on stage once, so for three cats, duplicate the cat character (the copy button next to its name in the **Characters** list) and repeat step 3 for each one. Each pet gets hungry on its own timer. If only one pet at a time should get hungry, set Hungry to **When told to (command)** instead, and use a looping **Start Timer** that picks a pet at random (**Set Variable** → *Pick*, a random number) and plays that pet's Hungry animation.

**Make it your own:**
- a sound or hearts when it eats: **Effects** on the Eat animation (see "Add sparkles or a sound to an animation");
- a little hop or tail wag that goes on for a few repeats: **How many times?** → **A few times each time** (see "Make a 'Now and then' animation repeat a few times");
- a sad walk while it's hungry, or slower steps: **Other walk and stand** with a **Speed (%)** (see "Change a pet's walk and idle with its mood");
- a pet that trots after the player: **Follow a character** (see "Make a character follow or chase another").

**An animation's On click** works for any animation, not just pets: it runs while that animation plays. By default it replaces the character's own On click. Choose **Run it too, after these** to keep both.

## A pet that grows up (baby, teen, adult)

Make the pet **one character** with a pose for each stage, so its movement, clicks and everything else keep working as it grows.

1. Open the character and click **Add pose** for each stage, for example *Baby*, *Teen* and *Adult*.
2. Select a stage and add its pieces with **Add Layer**. They belong to that stage only. Shared pieces (a collar, say) can stay on **All poses**.
3. Give each stage its own faces: select an expression and click **Make a [stage] version**, or **Add** new ones while that stage is selected.
4. Open **Animations** with the stage selected and click **Make a [stage] version** on *Walk*, *Stand*, *Blink* and so on. Change the frames and timing for that stage. The name is what links them: a movement set to *Walk* plays each stage's own *Walk*, so its walk and stand lists show each name once.
5. Select *Baby* and click **Make it the starting pose**.
6. To grow up, use **Change Pose** → *Teen* when *Age* reaches 10. Put it in a Watcher in Player controls, or in a **Parallel** common event: a **Branch** with *Age* **is at least** 10, and **Change Pose** → *Teen* inside it. Use **is at least** rather than **is**, in case the number jumps past 10. The event checks again and again, but it only changes the pose once.

   **Nothing happens when the number is reached?** Look at the event's tag in the Common Events list. **Called** means it only runs when a Call Common Event command or a button starts it, so it never notices the number changing. Change its **Trigger** to **Parallel**.

   **More than two stages:** *Age is at least 10* is still true at 20, so two separate branches would both run. Use **one** Branch with the highest stage first: **If** *Age* is at least 20 → *Adult*, then **+ Otherwise if** *Age* is at least 10 → *Teen*. Only the first part that fits runs. (Watchers don't need this: each one runs once, when its condition first becomes true.)

The pet keeps its spot, its stats and its expression name; its pictures, faces and animations switch to the new stage. Movement keeps using *Walk*, which is now the teen's walk.

**A stage that doesn't move**, like an egg that hatches into a baby: open the pet's movement in **Player controls** and untick *Egg* under **Moves in these poses**. The egg stays still, without that movement's walk or stand, and starts moving as soon as it changes to a ticked pose.

**A different movement for each stage**, like a slow baby and a fast adult that follows the player: add one movement per stage, and on each one tick only that stage under **Moves in these poses**. Only the movement for the pet's stage moves it and plays its walk and stand.

If you'd rather make each stage a separate character, use **Change Character** in the Watcher instead. Each stage then needs its own movement in Player controls. The new character appears right where the old one is standing, even after it walked there, and plays its own animations.

## Make a pixel art game look sharp

Pixel art is drawn small and shown big. By default the game smooths pictures as it makes them bigger, which suits painted art but turns pixel art soft and blurry. Tell Flourish the game is pixel art and it keeps the hard edges instead.

**For a new game:** in the **New project** window, tick **Pixel art game**.

**For a game you already have:** open **Settings → General → Game window** and switch on **This is a pixel art game**. You can switch it off again there at any time.

With it on:
- every picture in the game keeps its hard edges however big the window is: characters, backgrounds, images, the pictures on your screens and menus, particle pictures and custom mouse pointers;
- the editor shows your art the same way, so what you see while you work is what players get;
- built games keep every pixel. **Build Game → Make the game smaller → Make pictures smaller** always saves with **No quality loss**, because the smaller setting would smudge flat colours;
- shrinking pictures in the sprite importer keeps hard edges as well.

Rain, fog, light and other effects stay soft, so they don't turn blocky.

Good to know:
- It is one setting for the whole game. If the game mixes pixel art with painted pictures, the painted ones will look rougher than before when they are shown smaller or bigger than they were drawn.
- Text stays smooth. Pick a pixel font in **Settings → Fonts** and use it at the size it was made for.
- Pixels look most even when the picture is shown at a whole multiple of its size (2×, 3×, 4×). At in-between sizes some pixels come out a little wider than others. Drawing your art for the game's size (**Settings → General → Game window → Game Resolution**) keeps that small.

## Make an animation speed up and slow down by itself

1. Open the character, then **Animations**, and pick the animation.
2. Under **Speed (%)**, set **From** and **to**, for example 70 to 130.

A new speed is picked each time it plays or repeats, so a tail wag or a breathing loop never looks mechanical. Use the same number twice for a fixed speed (50 = half speed, 200 = twice as fast). 100 plays it as it was made.

## Make a "Now and then" animation repeat a few times

A **Now and then** animation plays once when its turn comes. For a tail wag, a hop or a yawn that should go on for a bit before the character goes back to normal, let its turn repeat:

1. Open the character, then **Animations**, and pick the animation.
2. Set **When does it play?** to **Now and then (blinking)**.
3. Under **How many times?**, pick one of these:
   - **A few times each time**: set **Times**, for example 2 to 4. It plays that many times in a row.
   - **For a while each time**: set **Seconds**, for example 3 to 8. It keeps repeating for that long, then finishes the repeat it's on, so it never stops halfway through.

A new number is picked each turn, so no two turns look the same. Use the same number twice to always get that one. The line under the boxes says what will happen.

Everything else works as before:
- **Chance it plays (%)** is rolled once, when the turn comes. If it plays, it plays the whole turn.
- **Wait at least** and **At most** count from the end of one turn to the start of the next.
- **Speed (%)** with two different numbers picks a new speed for each repeat.
- In **Effects**, a sound or particles set to **Each time it starts** play at every repeat, and a variable change counts every repeat. For something that happens once per turn, use **Once, when it begins** (see "Play a sound when a character's animation changes").

The animation should end the way it starts, so the repeats join up smoothly. Press play in the Animation Studio to see it repeat.

**An animation a command plays** can do the same. With **When does it play?** on **When told to (command)**, **How many times?** offers **A few times** and **For a while** next to **Once** and **Repeat**. A **Play Character Animation** then plays it that many times, or for that long, and it ends:
- **When it ends** decides what shows afterwards, as for **Once**;
- **Wait until it ends** on the command waits for the whole run, so the next command starts after the last repeat;
- a Parallel common event leaves it alone until it has finished, then plays it again.

Use it for a wave that goes on for three swings, or a cheer that lasts a few seconds, without having to stop a repeating animation yourself.

**An animation that plays when the character appears** can do it too. With **When does it play?** on **All the time**, **How many times?** offers **A few times, when they appear** and **For a while, when they appear** next to **Repeat** and **Once, when they appear**. With a **Chance it plays (%)**, the chance is rolled once as the character appears; if it plays, it plays the whole run, and **When it ends** decides what shows afterwards.

## What animations do while the game is paused

They stand still, and carry on from the same frame afterwards. Nothing plays ahead while a menu is open: a **Now and then** animation's turn doesn't come, an animation a command played doesn't run out, and no start or end sounds play.

The game counts as paused while any of these is showing: the pause menu, the Save, Load or Settings screen, the text log, a "do you want to quit?" box, a screen of yours set to **While it's open → The game pauses**, or when the game window is hidden. It is the same rule timers and Parallel common events follow.

A character placed **on a screen** (a Character Preview) keeps animating while that screen is open, so a pet room built as a screen stays alive. Only characters on the stage behind it stand still.

## Make a character's animations faster or slower

**Always:** open the character's **Animations**. Under **Add animation**, set **Speed of all animations (%)**: 50 = half speed, 200 = twice as fast. Each animation's own **Speed (%)** still works on top.

**During the game:** add **Change Animation Speed**, or the same action on a button or key.
1. Pick the character (or the player's character).
2. Under **Which animations**, keep **All of them**, or pick just one, like *Blink* or *Walk*.
3. Under **Change**, pick **Faster by**, **Slower by**, **Set to** or **Back to normal**, and set the **Amount (%)**.
4. Leave **For (seconds)** empty to keep it until changed, or set it for a while, like a sleepy pet for 10 seconds.

**All of them** changes walking, standing, blinking, talking and every other animation the character plays. A single animation's change multiplies with it: Blink at 50% while all of them are at 200% blinks at the usual speed. **Back to normal** on one animation resets only that one. To change how fast a character moves across the screen, use **Change Movement Speed**.

## Add sparkles or a sound to an animation

1. Open the animation in **Animations**, then **Effects**.
2. Add **Particles** (pick an effect, how many, and **Where on them**: **Head**, **Middle**, **Feet** or **Custom**, with an optional spread) or a **Sound**.
3. Choose when: **Each time it starts**, **Each time it ends**, or **Both**. A sound can also **Loop while it plays**, like a purr. **Once, when it begins** is for a sound or burst that marks the change to this animation (see the next recipe).

Add as many as you like, for example a heart burst and a "pop" sound together. Effects set to **Each time it starts** or **Each time it ends** run every time the animation loops, and looping sounds stop when the animation or the character goes away.

## Play a sound when a character's animation changes

A pet that chirps when it starts to walk, or a "hm?" when its sad idle takes over from the happy one:

1. Open the animation it changes **to** in **Animations**, then **Effects**.
2. Click **+ Sound** and pick the sound.
3. Under **When**, choose **Once, when it begins**.

The sound plays when that animation takes over, and not again while it repeats. That covers every way an animation can begin:
- a **Play Character Animation** command or action plays it;
- its turn comes (**Now and then**), once per turn even when the turn repeats;
- its **Play only when…** becomes true, for an **All the time** animation;
- the character starts walking or stops (walk and stand animations), or its mood swaps in **another walk and stand**;
- the character appears, or changes to a pose with its own version of the animation.

For the same sound on every change, add it to each animation the character can change to. **Particles** have **Once, when it begins** too.

**A character shown on a screen** (a Character Preview, in a pet room or a status screen) plays its animations without their Effects unless you say so: select the preview in **UI / Screens** and tick **Play their effects too**, under **Play its animations**. Its sounds, particles and variable changes then happen on that screen as they do on the stage. It is off to start, so a character that is on the stage and on a screen at once doesn't make every sound twice or count a variable twice.

Closing a menu doesn't play it again: the animation was already playing. After loading a saved game it does play, as the animations start up again.

## Make a number go up each time an animation plays

1. Open the animation in **Animations**, then **Effects**.
2. Click **+ Variable** and pick the variable. Number and yes/no variables are listed.
3. For a number, choose **Add**, **Subtract** or **Set to**, and the **Amount**. A yes/no variable is set to **Yes** or **No**.

The variable changes each time the animation **finishes**: once for a one-time animation, and once for every repeat of a repeating one. An animation that is cut short (another one replaces it, or the character changes pose) doesn't count. It works for every animation: ones you play, **All the time**, **Now and then**, and walking and standing.

The change is the same as a **Set Variable** action, so the variable's lowest and highest value still apply, and anything waiting on it reacts: a **Watcher**, a **Parallel** event, or another animation's **Play only when…**. For example, let the main animation add 10 to *Excitement*, and give a second animation **Play only when** *Excitement* is at least 100.

While the game is paused nothing counts. If the game window was hidden for a while, the repeats it missed are not added afterwards.

## Change a pet's walk and idle with its mood

**An animation that only plays in a mood:** in the animation's settings, click **Play only when…** and add a condition, for example *Happy* is 80 or more. A happy hop that plays **Now and then** then only happens while the pet is happy. The condition is checked each time the animation's turn comes, so keep its waits short if it should start quickly. It also counts when the animation is a walk or stand animation; a **Play Animation** command still plays it.

**A different walk and stand:** in the scene's **Player controls**, open the pet's movement, and under **While it moves** click **+ Another walk and stand**. Pick the walk and stand animations, and when to use them (for example *Hungry* is 50 or more). The first one whose conditions are true is used, and the usual walk and stand otherwise.

## Make a character follow or chase another

1. Show both characters in the scene.
2. In the scene's **Player controls**, click **Follow a character** or **Chase a character**. The other character on stage is chosen for you; change it in the **Follow** box if needed.
3. **Follow:** set **Stay this close** (% of the screen width). It walks after them and stops once it's that close.
4. **Chase:** add actions under **When it catches them, run**, for example a variable + 1, an animation, or a jump to another scene. They run each time it catches them again after they got away.

The walk and stand animations, turning to face, the allowed area and **Stop or Start Moving** all work as they do for wandering.

**Tip:** "touching" uses each character's picture. If a picture has a lot of empty space at the sides, use **Trim** on the stage so the characters really meet.

## Pick up and carry a character or a picture

1. Add **Pick Up**: **Who picks it up**, and **What it picks up**: another character, or a picture (Show Image) or video (Play Movie as an overlay) from this scene.
2. Set where it's held: **Held at, across** and **down** (% of the carrier's picture; 50 and 45 is the middle of the body). The middle of what's carried goes there.
3. Move the carrier any way you like (**Move Character**, the arrow keys, wandering, following) and what it carries comes along, drawn in front of it.
4. Add **Put Down** with **What to put down** to leave it where it is now.

Both are actions too, so a button or key can pick things up. Each thing is carried by one character at a time: picking it up with another character takes it from the first. Saved games remember what's carried, and hiding either one ends the carry.

## Make a character faster or slower (power-ups, running, tired pets)

**A speed-up or slow-down:** add **Change Movement Speed** (in **Characters**), or use it as a button or key action.
1. Pick the character (or the player's character).
2. **Change:** **Faster by**, **Slower by**, **Set to**, or **Back to normal**.
3. **Amount (%)**, as a share of its normal speed: **Faster by 50** is one and a half times as fast, and **Set to 200** is twice as fast.
4. **For (seconds)**, if it should only last a while (a power-up, a slippery floor). Leave it empty to keep it until changed.

It works however the character moves: arrow keys, wandering, following or chasing. **Faster** and **Slower** add up, so each power-up can add a bit more. **Walk animation keeps pace** makes its steps speed up too. Saved games remember the speed. Showing the character again sets it back to normal.

**Running with a key:** in the scene's **Player controls**, open the character's key movement and tick **Hold a key to run**. Shift is the run key unless you pick another, and **Running speed (%)** is 200 unless you change it. The **Check controls** list tells players "hold Shift to run".

**Slower when tired or hungry:** in the movement's **Other walk and stand**, add a row with a condition (for example *Tired* is 50 or more) and a **Speed (%)**, like 50. You can leave its walk and stand animations empty. The usual walk then slows down to match.

## Slow down the music, or play it backwards

1. Add **Change Music** (in **Audio**) where it should happen.
2. Set **Speed (%)**: 50 is half speed, 200 is twice as fast. Without **Keep the pitch**, slower sounds lower, like a record. **Slide to the new speed** makes it change gradually.
3. For backwards, set **Direction** to **Backwards**.
4. Later, add another **Change Music** and leave it as it is (100% and forwards) to go back to normal.

It works on whatever song is playing, from where it is: going backwards at 1:00 into a 3:00 song continues from that same moment, backwards. Going forwards again carries on from where it got to.

**Backwards copies:** each song that plays backwards needs a backwards copy, made once in the editor. When you choose **Backwards**, copies are made automatically for the songs that scene plays. Use **Add a song…** for others. Each copy is saved with your sounds as "(reversed)" and adds about one song's size to your game. Playing backwards then costs nothing while the game runs. A song without a copy keeps playing forwards.

Change Music is an action too, so a button or key can rewind the music. Saved games remember the speed and direction.

## Do something when the player walks onto a spot

1. Add a **Hot Spot** where it should happen (any shape, including triangles and hexagons).
2. Set **Trigger** to **When a player-controlled object enters** and pick the moving object.
3. Add the actions: change scene, give an item, set a variable, start a mini game…

## Run actions when a number reaches a value (Watchers)

1. In the scene's **Player controls** (or **Settings** → **Player controls** for the whole game), find **Watchers** and click **Add watcher**.
2. Under **When this becomes true**, add a condition, for example *HP ≤ 0* or *Coins ≥ 10*.
3. Choose whether it **Runs** **Once per playthrough** or **Every time it becomes true**.
4. Under **Then run**, add the actions: go to a game over scene, give an item, show a message…

A watcher waits while menus, choices or the pause menu are open, and saved games remember which watchers have already run.

## Make a hot spot follow a character

1. Add a **Hot Spot** in the scene where the character is shown.
2. Under **Follow**, pick the character (or a picture).
3. Set its **Size** if you want it bigger or smaller than the character's outline.

The spot covers the character wherever it moves and hides while the character is off screen. It works for clicks, hovering and walking onto it.

## Lose HP when an enemy touches the player

1. Make the player move with keys, and the enemy wander or move with **Move Character**.
2. Add a **Hot Spot** that **Follows** the enemy, with **Trigger** set to **When a player-controlled object enters**.
3. Pick the player under **Object**, and tick **Also notice other movement** so it counts when the enemy walks into the player.
4. Add the action **Set Variable** → *HP*, **Subtract**, 1.
5. Add a **Watcher** for *HP ≤ 0* that goes to your game over scene.

## Give a character a shadow on the ground

1. Open the character and find **Shadow and light**.
2. Under **Ground shadow**, pick **Soft oval** (a soft shadow at the feet) or **Cast shadow** (the character's own outline lying on the ground).
3. Set the width or length, **Darkness** and **Softness**. If the art has empty space under the feet, use **Raise** to move the shadow up to them.
4. A cast shadow **Leans** left, right, or **Away from lights**. With **Away from lights**, it falls away from any light that lights up characters (see the next recipe):
   - it's shorter, darker and crisper near a light, and longer, lighter and softer further away;
   - when the light is behind the character, the shadow falls toward you, onto the floor in front of their feet, so leave some floor showing below them.

The shadow moves, turns and flips with the character, swings round smoothly as they walk past a light, and stays on the ground when they hop.

## Let lights shine on characters

1. Add **Place Lights** and place your candles, stars or bulbs.
2. Tick **Light up characters**. Set the **Strength** and how far the light **Reaches**.
3. Press **Play**: characters near a light get brighter on the side facing it, in the light's color, and cast shadows set to **Away from lights** fall away from it.

Placed lights sit behind the characters (unless you tick **Show in front of characters**), so they work like real light from behind:
- as a character walks up to a light, the side facing it lights up more;
- standing right in front of it, the front of the body stays unlit, and the light glows around their edges;
- walking on, the other side lights up.

The **Spotlight** and **Flashlight** commands have the same **Light up characters** option, and so do particle effects (**Spawn Particles** → effects): glowing fireflies, magic or embers brighten the characters they pass. Particles drifting behind a character light it from behind in the same way.

To keep a character out of the light, tick **Not lit by any lights** in its **Shadow and light** settings.

## Place a sunbeam, a shimmer or fireworks

1. Add **Place Lights**, then click **+ Sunbeam**, **+ Shimmer** or **+ Fireworks**.
2. Drag it into place on the scene preview.
3. Set it up:
   - **Sunbeam:** a soft shaft of light from its spot, like light through a window. Set its angle, length and width, or drag the small square at the end of the beam to aim it.
   - **Shimmer:** a shimmering patch of light, like over water or a magic portal. Set its width and height, and whether sparkles rise through it.
   - **Fireworks:** rockets that burst around the spot again and again. Choose a festive mix or one colour, how far they spread and how often they go up.
4. Tick **Light up characters** so they light characters near them too: a sunbeam along its length, a shimmer softly, and fireworks with a flash as they burst.

They also work on UI screens: **Screen effects** → **Lights**.

## Hearts floating up from a character's head

1. Add **Spawn Particles** and pick or make an effect, for example with **Shape** set to **Heart**.
2. Under **Start from**, pick the character. Set **Where on them** to **Head** (or **Middle**, **Feet** or **Custom**).
3. To scatter them over the head instead of one point, set **Spread across (%)** (like 40) and **Spread up and down (%)** (like 5).
4. Choose how they move:
   - **Float up and fade:** **Direction from** 90 **to** 90 (80 to 100 for a little fan), **Wind** 0, **Gravity** 0 or a little below, like -10, and **Fade out** on.
   - **A fountain that falls back down:** **Direction** 70 to 110, speed 260 to 300, **Gravity** about 400.
5. For mixed sizes, set **Minimum size** and **Maximum size** apart, like 12 and 32. Turn on **Start upright** and set **Spin** to 0 so the hearts don't tilt.

The particles keep coming and follow the character as they move. **Particles / second** sets how many, and **Stop Particles** with the same tag stops them. Sparkles at the feet work the same way with **Feet**.

For a puff each time an animation plays (a happy hop), use the animation's **Effects** instead (see "Add sparkles or a sound to an animation").

## Send particles to a character (XP orbs, coins, magic)

1. Add **Spawn Particles** and pick an effect (stars or magic look good).
2. Set the emitter where the particles start, for example where an enemy was.
3. Under **Send to**, pick a character, a picture or a hot spot in the scene.
4. Set **How many**, the **Flight** time and how long they **Skim** around the target.
5. Under **When they arrive**, add actions, for example **Set Variable** → *XP*, **Add**, 1. Choose whether they **Run** **Once, when all have arrived** or **As each one arrives**.

The particles curve toward the target, swirl around its outline and fade.

## Send out an exact number of particles

For a burst of exactly 10 hearts or 20 coins:

1. Add **Spawn Particles** and pick an effect.
2. Under **Effects**, set **How many** to **A set number, once**, then type the **Number of particles** (up to 200).

They all come out together, and the effect ends by itself when they're gone, so it needs no Duration or Stop Particles. To make them fly to a character, use **Send to** and its own **How many** instead (see "Send particles to a character").

## Particles that bounce off characters

On a particle effect, set **Around characters** to **Bounce off** (sparks or confetti hitting someone) or **Flow around** (petals or dust sliding past).

## Show a countdown on screen

1. Add a **Start Timer** command. Choose **Countdown** and how many seconds.
2. Under **Show the time**, tick **Show it on screen**. A **Start Timer** action (on a button, a click or a watcher) has the same tick box.
3. Pick where it goes, whether it shows **1:30** or **90**, its size and colors, and optional words before it ("Time left").
4. For a countdown, **Warn at** turns the time red and makes it pulse near the end (for example at 10 seconds).

Fill in **When it finishes, run** for what happens when time runs out.

## Make a number go up or down by itself

A pet's hunger that rises by 2 every 5 seconds, or money that ticks up fast:

1. Add a **Start Timer** command. Choose **Stopwatch** to count up or **Countdown** to count down.
2. Set where it starts and stops: **Start at** and **Stop at** for a stopwatch, **Count down from** and **Count down to** for a countdown.
3. Set **Tick every** (how often it changes, in seconds) and **Change by each tick** (how much).
4. Under **Show the time**, pick the number variable in **Show on a number variable**.

The variable changes on its own while the game plays. Show it with a Meter or `{Hunger}` in text, and use it in conditions. Tick **Loop** to start over each time it reaches the end, and use **Stop Timer** with the timer's name to stop it.

## Change something a while after a variable changes

For example, set *Thirst* back to 0 twenty seconds after it reaches 100.

1. In **Common Events**, make an event and set its **Trigger** to **Parallel** (it repeats in the background while the game plays).
2. Add a **Branch** with the condition *Thirst* **is at least** 100.
3. Inside the branch, add **Start Timer**: **Countdown** from 20, named *thirst*. Under **When it finishes, run**, add **Set Variable** → *Thirst*, **Set**, 0.

In a Parallel event, Start Timer starts the timer only if it isn't already running, so the event repeating doesn't restart it. Give each timer its own **Timer name**: timers with the same name, or with no name at all, count as one timer, so one would restart or hold up the other. The name box tells you when another timer has the same name. Timers keep counting while your screens are open. A screen whose **While it's open** is **The game pauses** stops them until it closes.

If a click fills *Thirst* (a button, or clicking the pet), you can skip the event: add the same **Start Timer** to that click's actions.

## Show a mood bubble or animation while a variable is set

For example, a pet shows a "!" bubble and plays its Hungry animation while *Hunger* is at least 100.

1. In **Common Events**, make an event with the **Trigger** **Parallel**.
2. Add a **Branch** with the condition *Hunger* **is at least** 100. Inside it, add **Show Image** (the bubble, placed over the pet) and **Play Animation** → the pet → *Hungry* (with **How many times?** on **Repeat** in the Animation Studio).
3. Click **+ Otherwise** on the branch. In that part, add **Hide Image** → the bubble, and **Play Animation** → the pet → **None (stop the current one)**.

The event repeats, but it doesn't start things over: a picture that's already showing stays, and an animation that's already playing keeps going. An animation that plays **Once** plays to its end, then plays again while the condition is still true. The stop in the Otherwise part leaves an animation that's still playing to finish, so an *Eat* started by a click isn't cut off. To also stop the pet wandering while it's hungry, add **Stop or Start Moving** in each part.

## Count things and show the count

1. Make a number variable, for example *Coins*.
2. Each time the player earns one, use **Set Variable** → *Coins*, **Add**, 1.
3. Show it with **Show Text**: write `Coins: {Coins}` and tick **Keep the {variables} in this text up to date**. The number changes as the player collects.
4. To react at a number, add a branch after the Set Variable with a condition such as *Coins ≥ 10*.

## Fade part of a character in and out

1. Open the character, then **Animations**.
2. On a layer's row, click the **Fade** strip to add a key, and pick how visible it is (0% is fully see-through, 100% fully visible).
3. Add a second key later in the timeline. The piece fades smoothly between them.

Good for a glow that pulses (loop it), a blush that fades in, or tears that appear.

## Fireflies or petals drifting around your characters

1. Add **Spawn Particles** and pick an effect (fireflies, petals, magic…).
2. Set **In front or behind characters** to **Some in front, some behind**. New Fireflies, Petals, Confetti, Dust, Bubbles and Embers effects start that way.
3. **Share in front (%)** sets how many drift in front (50% = half). To keep them all on one side, pick **In front of characters** or **Behind characters** instead.

Each particle stays on its side; the ones behind look a little smaller and softer, which gives the scene depth.

## Let players hide the text box to look at the scene

During the story, players can **right-click** or **middle-click** to hide the text box, its name tag and the Quick Menu. Any click, tap or key brings them back, and the story doesn't move on.

- **A Hide button:** new projects have one in the Quick Menu. In older projects, tick **Hide** in **UI / Screens → In-Game UI → Quick Menu**.
- **A key or your own button:** use the **Hide Text Box** action, for example in a key binding.
- **No right-click hiding:** untick **Right-click hides the text box** in **Settings → Player Controls**. The Hide button and the action still work.

The text box doesn't hide while a choice, text input or mini game is on screen.

## Let players skip only the text they've read

Flourish remembers which lines each player has read, in every playthrough.

1. Go to **Settings → General → Player defaults** and turn on **Skip only text they've read** (under Enable Skip). New projects start with it on.
2. To let players choose, put a **Settings Toggle** set to **Skip only text I've read** on your Settings screen. New projects have one. In older projects, select the Settings screen and use **Add missing settings**.

Skip and Ctrl then stop at the first line the player hasn't read. With it off, they skip everything. A click always stops skipping.

## Add a Language button to the Settings screen

New projects have one. It stays hidden until your game has a second language and a language screen, then opens that screen.

- **Older projects:** once the game is translated, open the Settings screen in **UI / Screens** and click **Add missing settings**.
- **Any other button:** use the **Choose Language** action.
- **A button for one language:** use the **Set Language** action, for example on two flags in your own menu.

Players can switch in the middle of a scene. The line on screen and everything after it change right away.

## Let players quick save and quick load

In every game, players press **F5** to quick save and **F9** to load it. This works at any moment, also at a choice, on a map or in a mini game, unless you set it otherwise (see below). The quick save has its own slot, so it never replaces a numbered save.

- **Q.Save and Q.Load buttons:** new projects have them in the Quick Menu. In older projects, tick them in **UI / Screens → In-Game UI → Quick Menu**.
- **On the Load screen:** select the save slots and tick **Show the quick save on Load screen**.
- **Your own button:** use the **Quick Save** or **Quick Load** action.

The words "Saved" and "No quick save yet" can be changed in **UI / Screens → In-Game UI → Player Labels**.

## Choose when players can save

In **Settings → Player Controls**, **When players can save** offers:

- **Any time**: the usual way.
- **Not at choices and mini games**: also not at text inputs, maps, phone questions and calls. Good when each decision should count.
- **Only when…**: you add conditions. For a horror game with safe rooms, make a variable `Safe`, turn it on in the safe room and off when the player leaves, and pick it as the condition.
- **Never**: F5 doesn't save, and the Quick Menu has no Save buttons.

Tick **Also on Save screens** if your Save screen should follow the same rule. The message players see when they can't save is yours to write, or leave it empty. **Auto Save** and save buttons you place yourself always work, so a typewriter or a bed can still save the game.

## Choose when players can go back

Players go back with the Quick Menu's **Back** button, the up arrow key, Page Up or the mouse wheel. In **Settings → Player Controls**, **When players can go back** offers:

- **Always**: they can also answer differently. New projects start with this.
- **Always, answers replay by themselves**: going on again gives the same choices and typed answers by themselves, without showing them. Mini games, maps and replies play again. Projects made before December 25, 2026 do this until you pick something else, because games did it then.
- **Always, but answers stay**: they can read everything again, but choices and typed answers can't be changed. Mini games, maps and replies stop the way back.
- **Not past an answer**: choices, text inputs, mini games, maps and replies are final.
- **Only when…**: you add conditions.
- **Never**: the Quick Menu has no Back button.

With **Only when…** and **Never**, a button you place yourself with the **Skip Backward** action still works. That way going back can be a power in your story, for example a watch that turns back time.

## Let the story wait while the phone is open

In **UI / Screens → In-Game UI → Phone**, under **Shell & position**, **While it's open** offers:

- **The story waits during calls**: lines, Auto and Skip wait until the call is over. Chats and apps don't stop them.
- **The story always waits**: also while the player reads chats or uses apps. A click beside the phone puts it away.
- **The story keeps playing**: for games where the phone is part of the scene.

One corner call can be different: set **While they talk** on its **Incoming Call** command.

## Let players change the text size

New projects have a **Text size** slider on the Settings screen, from 80% to 150%. It changes the story text, names, choices and the text log.

In older projects, select the Settings screen in **UI / Screens** and click **Add missing settings**.

## Play with a controller

Every game works with a controller (Xbox, PlayStation and most others), with no setup:

- **A** continues the story or presses the highlighted button. **B** goes back, and during the story it puts the highlight away, so **A** reads on again. **Start** opens the pause menu.
- **Y** opens and closes the text log, **X** hides the text box, **LB** rewinds, **RB** skips, **Back** turns auto mode on and off.
- The **D-pad** or left stick moves a highlight between buttons, also in questions, on the phone and on maps. In scenes where the player walks, it walks, whichever keys you chose. In mini games that use the arrow keys, it works as those.
- The **right stick** moves a pointer that works like a finger: **A** presses what it points at, and holding **A** drags. Use it for hot spots, puzzles and buttons in walking scenes. **B** puts it away.
- In a mini game, **A** starts it after its intro, and **RB** highlights **Skip** if the game can be skipped.
- To type a name, press **A** on the text box: an on-screen keyboard opens.

The highlight only shows while the controller is used, so mouse and touch players see nothing new.

## Make a demo of your game

1. Open **Build Game** and tick **Make a demo**.
2. Under **The demo ends when the player reaches**, pick the first scene that isn't in the demo.
3. Check the scenes under **Choose the scenes**. Untick any you want to keep for the full game.
4. Under **At the end, show**, keep the ready-made "Thanks for playing" screen or pick one of yours. You can add a link to your store page for **Get the full game**.

Your project isn't changed. The scenes left out aren't in the build, and most pictures and sounds only they use aren't either. All pictures of your characters, gallery and chapter pictures, and what your common events use stay in.

## Make your built game smaller

In **Build Game**, under **Make the game smaller**:
- **Make music and sounds smaller** saves them in a smaller format. **Best sound** shrinks them a bit; **Smallest** shrinks them more and still sounds good. Each sound keeps its exact length.
- **Make pictures smaller** saves still PNG pictures as WebP. **No quality loss** keeps every pixel the same; **Smallest** makes them much smaller with a tiny quality loss. Animated pictures stay as they are.

Both start off, and only the built game changes; your project stays as it is. A file is only swapped when its new version is clearly smaller. The first build takes longer; later builds reuse the work. Listen to your game after building, in case a sound lost more quality than you like.

Web games use a sound format every browser can play, so their music and sounds shrink less.

**Which desktop format?** A **Standalone .exe** unpacks the whole game every time it opens, so a big game can take a long time to start. For a big game, choose **Installer** or **Folder**: they open much faster.

## Add achievements

1. Go to **Settings → Achievements** and click **+ Add achievement**. Give it a name.
2. Unlock it with the **Unlock Achievement** command, or with the **Unlock Achievement** action on a button or choice.

Every game remembers unlocked achievements on the player's computer. To show them on Steam too, see the next recipe.

## Put your game on Steam, with achievements and cloud saves

You need a Steamworks account and your game's **App ID** (Steamworks gives one to each game you add).

1. In **Settings → Achievements**, give each achievement a **Steam name**, like BEST_FRIENDS. On the Steamworks website, make the same achievements with the same API names, and add their pictures there.
2. Open **Build Game → Desktop**, tick **Add Steam features** and type your **Steam App ID**.
3. The first time, click **Download Steam support**. It's a small download, kept for every later build.
4. Build. The game comes out as a folder, with **HOW TO PUT YOUR GAME ON STEAM.txt** next to it. The guide covers uploading, cloud saves and testing achievements.

Cloud saves need no setup in Flourish: you turn on Steam Auto-Cloud in Steamworks, as the guide says. Under the desktop formats, **Steam Deck check** shows what Valve looks for before a game gets the Steam Deck Verified badge.

## Keep your Android signing key safe, or bring it back

Every update of an Android game needs the same key the game was first published with. Flourish makes one with your first Android build, and puts a copy of it and a note next to your game.

1. Open **Build Game → Android** and look for **Signing key**. It says whether there is a key on this computer.
2. **Save a copy** puts the key and its note into a folder you choose. Keep both somewhere safe, and never give them to players.
3. On a new computer, or after installing Windows again, bring the key back before your first build. Click **Download Android tools** and wait until they're ready: Flourish checks the key with them. Then click **Use a key I already have**, pick the key file and click **Use this key**. If the note is in the same folder, Flourish fills in the password for you.

If there is a key already, Flourish asks before it uses another one, and keeps the old one. You can go back to it with **Use again**.

Players only need the **.apk** file, not the files next to it.

## Find a command when you don't know its name

The command list's search looks at what each command does, not only its name. For example, searching *dice*, *roll* or *random* finds **Set Variable**.

## All the mini game types

Wipe away · Assemble · Painting · Memory match · Hidden objects · Sliding puzzle · Quick taps · Timing meter · Code lock · Quiz · Spot the difference · Target practice · Blackjack · Rock, paper, scissors · Match-3 · Dice roll · Lockpick.

Ready-made games to start from: Go fishing, Pick the lock, Clean the window, Fix the photo and Cooking rush.

Every mini game can have conditions per stage, actions when something happens (an object found, a stage cleared), settings taken from variables, Easy / Normal / Hard, and its own look.
