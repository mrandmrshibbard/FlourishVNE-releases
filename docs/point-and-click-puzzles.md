# Point-and-Click Puzzles

Build an explorable room, find a key, unlock a door, and expand into inventory and drag-and-drop puzzles using Flourish's visual tools. No scripts required.

## Choose your tools

A puzzle combines something the player can interact with, a memory of what they have done, and an outcome. In Flourish, those are **hot spots or interactive elements**, **variables**, and **actions**.

| What you want | Tool to use |
|---|---|
| Click a door or investigate part of a background | **Hot Spot**, with the **Click** trigger |
| Click a separate object, such as a key | An **interactive element** with a picture and Click Actions, or a picture with a Hot Spot over it |
| Make several clickable areas on one picture | **Image Map**, or an interactive element of the type **Interactive Image** |
| Drag a piece onto its matching outline | An interactive element with **Draggable by player**, plus a Hot Spot with **Drag & Drop** |
| Remember that a clue was found or a door opened | A **Yes/No variable** |
| Require an item before an action works | An item quantity or variable checked by a **condition** |
| Carry objects between rooms | **Systems → Items** and an inventory screen |
| Use a key to open a door or change rooms | **Player controls → Add key action** |
| Finish after all pieces are placed | The screen's **Win Condition** |

**Scenes or screens?** A scene is your story's sequence of commands. A screen is a layout of pictures, text, buttons, and interactive areas. For a first puzzle, build the room as a **screen**, then open it from a scene with **Show Screen**. The story can wait there while the player explores.

Scene commands such as **Show Hot Spot** are useful when interaction belongs directly in a story scene. There is a separate example below.

This guide uses English editor labels. Translated labels or older releases may differ. If you are learning inside an existing project, save a separate practice copy first.

## Tutorial: find the key and open the door

The player enters a study. Clicking the locked door gives a hint. Picking up a key removes it from the room. Clicking the door again finishes the puzzle and continues the story.

You need a room picture and, optionally, a separate key picture. A plain background and a text label saying “Key” also work while you learn. You do not need an inventory for this first version.

### 1. Make the puzzle's memory

Open **Variables**, add these three variables, and select each to set its properties:

| Name | Type | Default | Scope | What it remembers |
|---|---|---|---|---|
| Key found | Yes/No | No / Off | Global | The player has picked up the key |
| Locked hint | Yes/No | No / Off | Global | The player has tried the locked door |
| Door opened | Yes/No | No / Off | Global | This puzzle is complete |

**Global** remembers progress when changing rooms during this playthrough. **Persistent** also remembers across new games, so leave these puzzle variables Global. Local variables reset when the scene changes.

Names such as “Key found” are names you choose in the editor; they are not code you must type into a script.

### 2. Create the room screen

1. Open **UI → Screens**, add a new screen, and name it **Study puzzle**. Keep your title, pause, save, and load screens separate.
2. Select the screen itself to open **Screen Properties**. Choose your room picture as its background, or use a plain color for now.
3. Leave **Continuous HUD** off. This room should appear when the story opens it.
4. Leave **Doesn't Block Scene Advancement** off. The story should wait until this puzzle screen closes.
5. Leave **Click Through** off, so clicking empty space does not click the story beneath the room.
6. Leave **Show Dialogue** off for this exercise. We will use Text elements for room hints.
7. Leave **When this screen closes** on **Default**. When opened by a blocking Show Screen command, closing it lets that command finish.

Add a **Text** element that says “Find a way out of the study.” Place it somewhere it will not cover the key or door.

### 3. Make the key collectible

1. Add an **Image** element and choose the key picture. Position it on a desk or shelf. If you have no key art yet, use a **Text** element reading “Key.”
2. Give that image or label a visibility condition: **Key found → is off**. A Yes/No condition may instead show “is No,” depending on its labels.
3. Select the screen, open **Interactivity**, and choose **Add Hot Spot**. You can also use **Hot Spot** on the screen's element toolbar.
4. Name the hot spot **Pick up key**. Move and resize it to cover the key. Keep it above the key artwork in the layer order so it receives the click.
5. Set **Trigger** to **Click** and add the same **Visibility Condition**: **Key found → is off**.
6. Under **Trigger Actions**, add **Set Variable**. Choose **Key found**, use the operation that sets its value, and choose **Yes / On**.
7. Optionally add **Play Sound** before Set Variable for a pickup sound.

The hot spot and key picture now both disappear after collection. The shared condition also prevents collecting the same key repeatedly.

> **Tip:** A hot spot is a clickable area, not the picture itself. Removing it cannot erase a key painted into your room background. Use a separate key image if the key should visibly disappear.

### 4. Give the locked door a helpful response

1. Add another hot spot over the door. Name it **Door — locked** and set its trigger to **Click**.
2. Set its **Visibility Condition** to **Key found → is off**.
3. Give it a **Set Variable** action that sets **Locked hint** to **Yes / On**.
4. Add a **Text** element saying “The door is locked. There must be a key nearby.”
5. Give this text two conditions joined with **AND**: **Locked hint → is on** and **Key found → is off**.

The player gets feedback instead of a click that appears to do nothing. The hint disappears when they find the key.

### 5. Let the key open the door

1. Add another hot spot covering the same door. Name it **Door — with key**, with trigger **Click**.
2. Give it the opposite **Visibility Condition**: **Key found → is on**.
3. Add **Set Variable → Door opened → Yes / On**.
4. Add **Close Screen** as the final action, and select **Study puzzle** as the screen to close.
5. Optionally place an unlock **Play Sound** action before those actions.

The two door hot spots share a position but have opposite conditions, so only one is available at a time. You do not have to write an “if/else” script.

For clearer feedback, add a Text element saying “You found the key. Try the door.” Give it the condition **Key found → is on**.

### 6. Open the puzzle from your story

In **Scenes**, create or select the scene where the player enters the study. Add this sequence:

| Order | Command | Setup |
|---|---|---|
| 1 | Dialogue | “Let's look around.” |
| 2 | Show Screen | Choose **Study puzzle** |
| 3 | Dialogue | “The key turns, and the door opens.” |
| 4, optional | Jump to Scene | Choose your next room or story scene |

Run **Test Play** from the scene's beginning. After the first dialogue, the room opens and the scene waits. Finding the key and clicking the door closes the room and reaches the success dialogue.

For this exercise, do not add a general-purpose Close button: it would let the player leave before solving the puzzle. If you later allow leaving and returning, use **Door opened** to decide whether to run the success dialogue or return to exploration.

### 7. Check your result

Start a fresh playthrough and try this order:

1. Click the door before collecting the key: the hint should appear and the room should stay open.
2. Click the key: the key and its hot spot should disappear, and the “found the key” message should appear.
3. Click where the key used to be: it should not award another pickup.
4. Click the door: the screen should close and the success dialogue should play.
5. Start a new game: the key should be back and the door should be locked again.

Use the preview's **Variables** tracker to watch Key found, Locked hint, and Door opened change. The editor canvas helps position things; **Test Play** is where you test the player's interactions.

## Add an inventory

Once the first puzzle works, you can turn the key into an item the player carries between rooms.

1. In **Systems → Items**, create **Brass key**, choose its icon, and set its starting quantity to **0**.
2. Add **Give Item → Brass key → 1** to the pickup hot spot, before setting **Key found** to On. Keep the Key found condition so the player cannot repeatedly collect it.
3. In **Systems → Inventory**, choose **Create inventory screen**. Review the proposed screen and apply it. Arrange the generated inventory as you like.
4. Add an Inventory button to the room and give it **Toggle Screen**, targeting that inventory screen. Keep the inventory's close control so the player can return to the room.
5. Test that collecting the key adds exactly one Brass key to the inventory.

If the key can later be spent or lost, check its **quantity variable is at least 1** when opening a lock, rather than relying only on Key found. The item editor shows the variable used for its quantity. Key found can continue to mean “this room's pickup has already been collected.”

### Use a carried key on a lock

This is an alternative to automatically using the key when clicking the door:

1. In Brass key's **Use & interaction** settings, enable **Usable** and **Click and drag to use**. Give it the **Drag tag** `study-key`.
2. Choose whether **Using decreases the count by one (consumable)** should be on. Turn it off for a reusable key or tool.
3. Replace the door's successful Click interaction with a hot spot whose trigger is **Drag & Drop** and whose **Accept objects tagged** value is `study-key`. Do not leave a Click action that bypasses this step over the same lock.
4. Put **Set Variable → Door opened → On** and then **Close Screen → Study puzzle** on this drop zone.
5. In Test Play, open the inventory and press the key's **Use** control. The inventory closes and the key is carried on the pointer. **Click the lock** to use it there; this inventory workflow does not require holding the mouse button down.

The carried-item route applies the item's use effect and consumption on a successful use. Do not also subtract or destroy the key in the drop-zone actions unless you deliberately want an extra cost. Test wrong items and empty stock as well as the successful key.

If you give several keys the same tag, the zone can accept any of them. Use a distinct tag such as `study-key` when only one key should fit.

## Make a drag-and-drop puzzle

Use this for matching symbols, fitting pieces into outlines, or putting objects in the right containers. This is dragging an object already on the screen, rather than carrying it from an inventory.

1. Create a separate practice screen and select **Screen Properties → Interactivity → Add interactive element**.
2. Choose **Image**, pick a puzzle-piece picture, and position it beside its intended destination.
3. In **Behavior**, enable **Draggable by player** and set **Drag tag** to `sun-piece`.
4. Enable **Snap back if not on hot spot** so an incorrect drop returns the piece.
5. Enable **Snap to hot spot center** if the piece should settle onto the matching outline. **Hide on drop** is available beneath that option if it should disappear instead.
6. Add a **Hot Spot** over the destination. Set its trigger to **Drag & Drop** and **Accept objects tagged** to `sun-piece`.
7. Optionally add a success sound to the destination's Trigger Actions.
8. Repeat for other pieces, using different tags when each piece has a specific destination.

An empty acceptance setup can accept more objects than you intended. Use explicit tags for a matching puzzle and test a deliberately wrong piece.

### Finish when every piece is placed

In **Screen Properties → Win Condition**, choose **All Elements Placed**. Add completion actions such as setting a Global Yes/No variable called **Puzzle solved**, then **Close Screen**. Open the screen with Show Screen just as in the room tutorial.

Set **When to run win actions** to **Once per playthrough** for a one-time reward. Choose **Once each time this screen opens** only if solving it again should award that result again. The legacy repeat option can run rewards again when other values update.

This checks **all draggable elements on that screen**, so keep unrelated draggable decorations on a different screen. A variable-based Win Condition is another option when completion depends on a counter or flag instead of placement. In its comparison list, `==` means “is equal to” and `>=` means “is at least.”

Keep a puzzle's lasting result in a Global variable, and decide what should happen on a return visit. Test saving partway through and after completion; each screen's resume/restart option decides whether its interaction details resume or restart.

## Make one picture with many clickable areas

An **Image Map** is useful for a room illustration, a world map, a machine panel, or a picture with several clues.

1. Select your screen and open **Screen Properties → Interactivity → Add Image Map**.
2. In the image-map editor, choose the background picture.
3. Add areas over the parts the player should interact with. Use rectangles or circles, or **Draw it** for an irregular outline.
4. Give areas clear names, such as **Bookshelf clue**, **Locked drawer**, and **Exit door**.
5. Set each area's actions and any conditions. One can reveal a clue, another can set a variable, and another can jump to a scene.
6. Choose **Done** to apply your changes. **Cancel** discards the draft.

You can also set an interactive element's **Element Type** to **Interactive Image** and edit its list of regions. Regions give one picture several click targets; **Draggable by player** moves the whole element. Start with one of these interaction styles before combining them.

## Put a puzzle directly in a scene

You can use **Show Hot Spot** without a separate room screen. For a simple switch:

1. Create a Global Yes/No variable **Switch pressed**, default Off.
2. In the scene, add **Set Background** for the room.
3. Add **Show Hot Spot**, position it over the switch, and choose the **Click** trigger.
4. Give it **Set Variable → Switch pressed → On**. Leave **Advance on click** off for this example.
5. After Show Hot Spot, add **Wait** and choose **Until a condition is true (live)**. Set that waiting condition to **Switch pressed → is on**.
6. Add **Hide Hot Spot**, selecting the switch hot spot, then your success dialogue or next scene.

The live condition keeps the story at the puzzle until the switch is used. An ordinary “wait for a click” is different: clicking elsewhere may satisfy it. If this puzzle should repeat, deliberately reset Switch pressed before showing it again. If it should stay solved, use that flag to skip the setup on a return visit.

## Other puzzle ideas

| Idea | Build it from |
|---|---|
| Search a room for three clues | One Yes/No flag per clue; a finish button with all three conditions joined by AND |
| Enter a safe code | A Text Input bound to a Text variable; an Enter button that checks the answer and provides wrong-answer feedback |
| Repair a machine | Draggable parts, matching drop zones, and a completion flag |
| Travel between rooms | Door hot spots with Jump to Scene actions; Global variables for progress |
| Reuse an inspection response | A Common Event called by several hot spots |
| Reveal a hidden picture | The wipe-away/reveal tools under Mini Games; see the Feature Workflows guide |

For a code with a leading zero, use a **Text** variable so `0427` stays four characters. Make failure feedback part of the design: a sound, hint, changed label, or visible response helps players understand what happened.

## Change a background or show a picture with actions

Use **Change Background** and **Show Image** in a button, hot spot, choice, or other action list. These actions change the running game; they do not edit your room design.

For a door-opening sequence:

1. Turn on **Run in order** for the door's whole action list and review the change. Existing lists keep their behavior until you choose this.
2. Add **Change Background**, select your open-door picture, and leave **Where** on the current scene or screen. Choose **Fade**, a duration in seconds, and **Wait for transition** if the next action should wait.
3. Add **Show Image**, click **New picture**, and name it, for example, “Light from doorway.” Choose its media and placement, then **Save picture**.
4. Add your sound, variable change, or next action. Test it with **Test Play**; use the usual **X** to leave.

**Pictures have names.** Showing the same named picture again replaces that picture. Give two pictures different names if you want both visible, even when they use the same image. **Hide Image → Use a named picture** removes one. A named picture belongs to the scene or screen where it was shown and disappears when that owner closes or changes. A named screen must already be open.

The picture editor includes position and size in percentages of the scene/screen, fit, layer, opacity, and anchor. Anchor **0** is the left/top edge, **0.5** the center, and **1** the right/bottom edge. **Available in** can restrict a picture to a scene, screen, or common event, or share its definition across the project. **Edit picture** changes every use of that definition; **Make a copy** creates a separate one. Cancel discards the open picture draft. **Remove picture** opens the usual reference review before changing any connected actions.

**Background layers:** a change replaces the base background. Extra planes stay visible, and a matching conditional background can still cover it. Choose **Cover other background layers** when the door change should take over. **Restore original background** returns to the authored backgrounds and their conditions. Look Around keeps its current view unless you select **Reset Look Around**.

**Videos:** a named picture can use video. Local **Play Video** actions can also use a named picture, including their **When the video ends, run** actions. Choose mute, loop, start and end in seconds; end **0** means the full clip. Turn off **Loop video** to run its finished actions. Fullscreen videos keep their existing controls.

**Action order:** an ordered list runs top to bottom, finishes called events before continuing, and uses the latest variable values. **Wait for transition** waits for media preparation and the fade, not for an entire video. Leave it off to start the next action together. A newer change to the same target replaces an unfinished one. Leaving the owner or cancelling a confirmation stops its remaining actions.

Saves made during events or transitions restore them. A screen set to restart on load restarts instead of restoring its pictures and pending actions. Your project file stores the picture definitions and action settings; Test Play changes never move your authored objects. Built games use the same behavior.

## Look around a wide room

You can let the player pan across a single background, like looking around an office or searching a room. You do not need separate parallax layers.

1. Choose a background for your scene or screen. Open **scene settings**, or select the **screen itself** in the screen editor, and turn on **Enable Look Around**.
2. Click **Add panning space** if it appears. This enlarges the background to **125%** and starts the canvas preview. If your picture already has room to move, click **Try movement** instead.
3. Move your mouse near the left or right edge **inside the picture**. You should see the room move. Click **Stop preview** before editing objects. Use **Test Play** to try the same movement with your game running.

**Want more room?** Increase **Background size**, or choose a wider picture. For a 1280 × 720 game, a 2560 × 720 still image gives roughly two views of horizontal space at **100%**. A picture matching the game frame has no travel at 100%; the editor now tells you when this is the case. Enlarging it crops the view to create movement without exposing empty edges. Nothing is enlarged automatically when you enable the feature.

**Choose the direction:** use **Left and right**, **Up and down**, or **Both directions**. The canvas sliders let you reach the part of the room where you want to place pictures and hot spots. Moving these sliders or trying the preview changes only your editor view.

**Advanced settings** contains optional fine controls. **Move toward the edges** keeps moving while the pointer is near an edge; **Follow the pointer** maps its position to the view; **Click and drag the background** lets the player pull the room around. On touchscreens, drag an empty part of the background. An **Image Map** counts as empty beside its areas: a drag there looks around, a tap is a click. **Starting view** sets where players begin: horizontal **0%** shows the left edge, **50%** the middle, and **100%** the right edge. Vertical starts work from top to bottom. Edge speed is measured in visible-view widths/heights per second and applies to edge control. Smoothing is in seconds; **0** responds immediately. The precise **Room zoom** value uses a multiplier: **1.25×** means **125% Background size**.

Use **Test Play** to test hot spots, objects, dialogue, and item drops, and check a built game too.

**What moves?** Pictures, characters, buttons, and hot spots belonging to that room move together. Their position and size percentages refer to the **whole room**: 75% across a room two views wide is one and a half view widths from its left edge. Scene dialogue and separate HUD/menu screens remain fixed. If you enable Look Around on a screen, all of that screen's elements belong to the moving room; put fixed inventory controls on a separate HUD screen.

Dragging an interactive object still operates that object. Looking around on empty background does not advance dialogue or a click-to-continue Wait. Use the dialogue box, your puzzle controls, or the usual keyboard controls to continue the story. Pause menus stop room movement.

**Saving and returning:** project saves keep your authored settings. Player saves keep the current view, and loading an older save without a recorded view uses the authored starting position. Revisiting a scene in the same game remembers its view. Closing and reopening a screen starts it at its authored position. A screen set to restart when a player save loads also restarts its view. New Game clears remembered views.

**Existing projects:** Look Around is off unless you enable it. Turning it on changes the coordinate space for that room, so review existing object placement after enabling it. While enabled, it takes over from that room's parallax and Pan/Zoom movement. Those settings and your existing object values are retained; switching Look Around off restores the original coordinate space. Automatic sizing uses a still image; a color or video background uses the game frame as its base size, with extra travel available through Room zoom.

## Make the puzzle comfortable to play

- Make click and drop areas forgiving. They can be larger than a small key or switch in the artwork.
- Provide a click/tap way to read important clues. Hover alone is not suitable for touchscreens.
- Use cursor changes, optional highlights, labels, and sound to suggest what can be used. Do not rely on color alone.
- Keep hints and inventory controls away from important objects and doors.
- Avoid putting story-changing actions on Hover: entering the area repeatedly can trigger them again.
- For reusable puzzles, use one completion flag per object where possible. Repeated clicks should not award unlimited clues or items.
- Give the player a clear route back from inventory, clue close-ups, and other sub-screens.

## Test and troubleshoot

| What happens | What to check |
|---|---|
| Clicking does nothing in the editor canvas | Run Test Play; the canvas is for selecting and positioning elements |
| A hot spot does nothing in play | Check its trigger, conditions, action targets, and whether another element is covering it |
| The story continues behind the puzzle | Leave Doesn't Block Scene Advancement off, and open this puzzle with Show Screen |
| A screen covers the puzzle or catches its clicks | Check overlapping screens, Continuous HUD, Click Through, and element layers |
| The key never disappears | Put the same visibility condition on both the picture and its hot spot; check that it is not painted into the background |
| A drop is rejected | Check the object's Drag tag, the target's accepted tag, its Drag & Drop trigger, and any item requirements |
| The key is removed twice | Check whether automatic consumption and your own Destroy Item/subtraction action both run |
| The success dialogue never plays | Put Close Screen last, target the puzzle screen, and check When this screen closes |
| New Game starts with the puzzle solved | Check for Persistent scope or a default value already set to On |
| Progress is lost on a return visit | Check for Local scope or setup actions that reset progress on every visit |

Test from the beginning as well as from a selected command. Starting partway through does not recreate every decision made in earlier scenes.

Also test saving and loading before collection, after collection, and after solving. Check the screen's resume/restart option too.

Before sharing your game, build it and repeat the same puzzle checks there, including touch input if you plan to support phones or tablets. This tutorial does not require optional machine translation or an internet connection.

## Use keys for puzzle actions

Open **Player controls** in the scene settings, screen properties, or **In-Game UI**. Scene controls belong to that scene; screen controls belong to that screen. In-Game UI controls apply across gameplay.

To let the player press E to open a door:

1. Open the puzzle screen's properties and choose **Add key action**.
2. Name it **Open door**, choose **Typed key**, then click **Choose a key** and press E.
3. Leave **On press** selected. Add the same key/item conditions you use on the clickable door.
4. Add the door's actions in order: change its background or picture, update its variable, then change rooms if needed.
5. Turn on **Show controls in game** if you want a visible hint. Use Test Play, then test a built game too.

You can also use an arrow key to **Jump To Scene** or **Go To Screen**. Use **Move with keys** for continuous movement; a key action runs once per press or release.

**Typed key** follows the key the player types. **Key position** follows that position even on a different keyboard layout. Changing the matching mode asks you to choose the key again.

**On release** runs only after an accepted press in the same place. Pausing, switching windows, loading a save or leaving the scene/screen cancels a held release. Long action lists finish before the same control can run again.

The top screen gets the first chance to use a key. A modal screen blocks controls underneath; a screen with **Click Through** passes unclaimed keys to eligible screens beneath, then the scene, then game-wide controls. A screen that pauses its scene still has working controls of its own. Real pause menus, history, typing, focused widgets and mini games keep their own keyboard behavior. Space/Enter also belong to active input-wait commands before key actions. Esc, Tab, modifier combinations and function keys cannot be assigned to a new key action.

Use the arrows beside a control to change its priority within that owner. Warnings explain overlapping shortcuts. In Test Play, **Check controls** (top left, with the other test tools) shows each control's owner, actions and status; **Show in editor** leaves the preview and opens its settings. This diagnostic does not appear in built games. The optional player hint does, and its control names can be translated in Translation review.

Adding, duplicating, removing or reordering controls supports Undo/Redo. Opening an existing project does not add controls or change its saved settings. Runtime presses do not edit the project; use ordinary Test Play save precautions when testing save actions.

## Move an object with keys or touch

1. Show a character, image or placed video in your scene, or add an Image, Character Preview or Interactive Image to a screen.
2. Select it and open **Player control → Move with keys**. You can also find moving objects in the scene or screen's **Player controls** section. Named pictures and videos created by actions are available there too.
3. Choose **WASD**, **Arrow keys** or **Custom keys**, then set the speed. The default is **240 game pixels/second**. Choose all directions, left/right or up/down.
4. Click **Try controls**, then click the game and hold a direction. The editing canvas still selects objects. **Restart**, **Reset sample** and **Exit preview** stay available, including in fullscreen. Exiting returns focus to the editor.
5. Turn on **Show touch pad** to offer an on-screen alternative. Test two directions together, then pause and resume.

**Try controls** uses a disposable copy and temporary player saves. It does not edit your project or overwrite your game's saves. It runs your actual scene/screen: an object still needs to be shown, and its conditions must be met. Test from the beginning too if earlier scenes set up the puzzle.

**Allowed area** keeps the visible artwork inside the game view by default. Expand it and choose **Draw an area** to limit movement to a rectangle; you can draw it or enter percentages of the owning scene/screen. Fitted media and content boxes affect its visible footprint. Artwork larger than the area in one direction stays where you placed it and doesn't move in that direction. Size, anchors, rotation and camera settings keep their existing meaning; movement speed uses the game's resolution, not monitor pixels.

Diagonal movement has the same speed as a straight direction; opposite directions cancel. A key action using the same key takes priority, followed by the first available movement in that owner. Conditions and modal screens use the same rules as key actions. Fullscreen movies cannot be moved; choose a placed/overlay video instead.

Movement follows the same object through pose or expression changes without restarting its media. A later placement, Move or Tween command takes over. Hiding the target suspends its controls. If a Show Image command leaves several copies visible, the most recent copy is controlled; earlier copies stay where they were. Dragging an Interactive Image begins at its current player-controlled position, and keys continue from the drop position.

**Saving:** project files retain your control settings and authored positions. Player offsets resume from saves. Screens configured to restart on load reset their movement.

### Place your own touch controls

In the screen editor, add **Player Controls**. Choose **Direction pad** or **Action button**, then select its **Linked control**. Position it, set its label and visibility, and keep each button at least 44 pixels wide and tall. Link an action button to the same key action as a clickable door so both use its conditions and actions. A linked control only operates while its scene/screen is eligible for input. Use a separate HUD for controls that should stay fixed while a room pans.

For a simple keyboard-free example, add a moving image and a touch pad to a puzzle screen. Create an **Open door** key action that goes to another screen, then link an Action button to it. In Try controls, move the image using the pad and tap Open door. For a doorway that reacts to movement instead, use the arrival trigger below. Ordinary click and drag/drop hotspots keep their existing behavior.

## Trigger a doorway by moving into it

1. Add an image to your puzzle screen. Enable **Move with keys** and **Show touch pad**.
2. Place a **Hot Spot** over the doorway. Choose a rectangle, circle, or drawn shape; position it on the canvas.
3. Set its trigger to **When a player-controlled object enters**, then choose your moving image. Both must belong to this screen. For a scene, use **Show Hot Spot** and an object controlled in that scene.
4. Choose **Once per visit** for a doorway used once per visit, or **Every entry** if leaving and returning should run it again.
5. Choose **Object center** for a precise doorway crossing, or **Visible image bounds** to react when any part of the image reaches it. Image bounds include transparent pixels; this is not pixel-by-pixel collision.
6. In the hot spot's actions, add **Set Variable** to mark the doorway reached. Add a sound or change the background if wanted. Put **Jump To Scene**, **Go To Screen**, or a close action last. Arrival actions run top to bottom, including called events.
7. Click **Try with outlines**. Click the game, move into the doorway with keys or the touch pad, and check the result. Cyan shows the object's bounds; the hotspot changes from yellow to green while occupied. **Restart**, **Reset sample**, and **Exit preview** work here too, including fullscreen.

Use the hot spot's usual conditions to limit when it reacts. Hidden or disabled objects and hotspots do not react. An invisible hotspot still works: **Draw the spot during play** only controls its appearance. An object on a separate HUD or another screen cannot activate this arrival trigger; existing cross-screen drag-and-drop remains available.

**Every entry** waits for the object to leave before it can fire again. **Once per visit** resets when the scene starts afresh or the screen closes and reopens; pausing does not reset it. Spawning, revealing, repositioning, or enabling a condition while the object is already inside does not fire by default. Enable **Also trigger when appearing inside** if you want those cases to count. Loading a save never invents an entry, even with that option on.

If arrival areas overlap, higher layers run first, then their list order. The preview names hotspots that detect the same object together. A later hotspot checks its conditions after earlier actions finish; navigation ends the old area's remaining work. A fast-moving object can cross a narrow hotspot even if it ends the frame beyond it.

Saves keep positions, occupancy, visit limits and unfinished ordered actions. A screen set to restart rebuilds its puzzle state. Loading into an occupied area does not replay the trigger.

The ordinary canvas edits placement. **Try with outlines** runs an isolated sample without changing your project or normal player saves. Test Play and built games use the same arrival behavior; the diagnostic outlines are editor-only. This feature provides movement and triggers, not walls, physics or pathfinding.

## Give a puzzle object dialogue

Add **Display Dialogue** to a button or hot spot's action list. Review **Run in order**, write the hint, and Apply. A following action waits until the player finishes reading. Dialogue can appear above a screen that pauses the scene; it does not need a separate Text element or a scratch variable just to display one hint.

For a door, write “The door is locked,” give that action a **Key found → is off** condition, and add the action that opens the door with **Key found → is on**. In Effects, combine **Wave + Rainbow**; highlight a word and use **Selected text effects** to add a separate emphasis. [The Courtyard walkthrough](dialogue-and-encounters.html) shows this complete example.

## Add a merchant with a 30% chance to appear

1. Make a character and expression in **Characters**. Keep the artwork in layers if parts should change separately.
2. In **Common Events**, create **Talk to merchant**, choose **Called**, leave it enabled, and add Dialogue commands.
3. Add a **Show Character** command near the start of the room scene. Choose the merchant, expression, pose and position.
4. Open **Chance & On click**. Expand and enable **Chance to appear**. Set **Chance** to **30%**, with **Try again → Once per scene visit**.
5. Enable **On click**, choose **Talk to merchant**, and fill in any event inputs. Add a readable **Click label** and use **Edit click area** to fit the artwork.
6. Use **Try encounter**. **Show character** bypasses chance for inspection; **Try chance** tests it; **New visit** starts another attempt. Exit, then **Apply**.
7. In Test Play, click the merchant when present. Leave for another scene and return to try a new visit.

A button, hot spot or key can also use the **Show Character** action. Review its ordered list and set the same options. The character belongs to the active scene, even when a screen action places it. A title menu without an active scene cannot spawn it. The attached click area moves and disappears with the sprite; no separate moving hot spot is needed.

Each Show has its own attempt. A miss counts, and hiding a successful encounter does not reset its once-per-visit attempt. False conditions and **Keep if already shown** do not roll. **Every activation** allows a new eligible run to try again. Thirty percent does not guarantee three appearances in ten visits.

Loading retains misses, visible characters and running conversations; a screen set to restart cancels unfinished interactions. See [the complete encounter guide](dialogue-and-encounters.html) and [character setup](character-poses-and-expressions.html) for preview controls and appearance details.

## More help

- [Getting Started](getting-started.html) — creating scenes, adding assets, and running your game.
- [Feature Workflows](feature-workflows.html) — see sections 23–26 for items and inventory, 32 for variables, 33 for hot spots, 36 for interactive elements, and 37 for mini games.
- [Documentation home](index.html).

## Add a custom particle effect

Use particles for dust, sparks, floating leaves, or a glowing puzzle area.

[View the particle editor example](examples/particle-library.png).

1. Import a small **static PNG, JPG, or WebP** in the Images library. Use PNG or WebP for transparent artwork. Animated images, GIF, SVG and video are not particle textures.
2. Open **Systems → Particle effects → New effect**. Give it a name, choose a preset or **Imported image**, and select your image.
3. Set **Particles / second**, **Lifetime**, size and speed. Size is the image's longest side; its proportions are kept. **Opacity** runs from 0 (invisible) to 1 (opaque). Turn on **Tint image with particle colors** if wanted; otherwise the image keeps its original colors.
4. Set the **Emission Area** and **Layer**. X/Y mark the area's center; width/height spread particles across percentages of the owning scene or screen. Size and speed use game-resolution pixels, so resizing the window keeps their relative appearance. Direction 0 points right, 90 points up; positive wind accelerates right and positive gravity accelerates down.
5. Click **Try effect**. **Pause**, **Restart**, **Reset sample** and **Exit preview** remain available in fullscreen. This sample tests the effect without changing your project or player saves. Save when satisfied.
6. Add **Spawn Particles** to your scene. Choose your effect and click **Use effect**. Give it a particle tag such as “Door glow”. Duration 0 keeps it running until stopped; a positive duration is in seconds.
7. To use it from a screen button or hot spot, put Spawn Particles in a **Common Event**, then add **Call Common Event** to the element's actions. The new effect belongs to that screen, uses that screen's layers, and disappears when the screen closes. Call **Stop Particles** with the same tag from that owner to stop it; optionally fade it out.

Changes below a linked effect apply only to that command. **Use library settings** clears those overrides; **Make independent** keeps the current settings without the link. Editing the effect in Systems shows its linked uses. **Duplicate** creates a separate effect; deleting a referenced effect uses the normal reference review.

New effects honor an emission rate of zero. **Follow variables** can control emission, wind, gravity and opacity. Pause or leaving the app freezes new effects; returning does not release a backlog. Limits keep decorative effects bounded: 32 simultaneous new effects, 512 particles per effect and 4,096 total. Use small textures: each must be at most 4,096 pixels on either side and 32 MiB encoded; decoded images and tints share a 64 MiB budget. Up to 16 distinct textures can be loaded together. If artwork is unavailable, the effect uses your **Hide particles** or **Use circles** choice.

**Existing effects:** opening a project does not upgrade its particles. Unchanged effects retain their previous size, placement and zero-rate behavior, including the old circle fallback for custom shapes. Choose **Use updated particle behavior**, check its sample, then Save to upgrade that effect explicitly. Check it again in Test Play alongside the rest of your scene.

**Saves and builds:** project files keep effects, links, overrides and imported artwork. Ongoing new effects resume their definition and remaining time from saves; individual particle positions are regenerated. Screens set to restart on load discard ongoing new effects. Imported textures are included in offline game exports. For cursor trails and click bursts, use the Mouse Pointer settings below.


## Add pointer effects and click sounds

[View the pointer setup example](examples/pointer-feedback.png). These examples show the actual editor controls with disposable sample artwork.

1. Create an effect in **Systems → Particle effects**, or use an existing updated effect. A small static image works well for sparkles, leaves or a custom pointer trail.
2. Open **In-Game UI → Mouse Pointer**. Choose an effect under **Trail**, **Click burst**, or both. Choose **Off** to remove either use.
3. For a trail, choose **Distance travelled** and its spacing, or **Time while moving** and its particles per second. A stationary pointer emits nothing. Touch taps get click effects, without a persistent trail.
4. Set particles per click and horizontal/vertical offsets. Offsets and spacing use game-resolution pixels; positive offsets move right and down. **Customize this use** changes size, lifetime, colors, tint and other appearance settings without editing the library effect. **Use library values** clears those overrides. The trail/burst controls replace the recipe's emission area and rate.
5. Choose an imported **Click sound** if wanted. **Interactive controls** covers accepted button, hotspot, dialogue and similar activations. **Any game-area click** also includes blank space inside the game frame. Dragging, disabled controls, cancelled touches, right-clicks and editor tools do not produce click feedback. Enter/Space activation of a focused control can place a burst at that control's center.
6. **Over game content** shows feedback above the game and below essential controls. **Behind screens and dialogue** places it underneath that UI; an opaque screen can hide it. **Menus too** includes title and pause menus.
7. Try the built-in pointer sample. Its **Pause sample**, **Resume sample** and **Restart sample** controls do not change the project or player saves. Then check Test Play with your actual screens and imported sound.

A control's own click sound replaces the global click sound. Enable **Also play global sound** on that control to hear both. Turn off **Use global click feedback** for controls that already run their own feedback actions. A **Play Sound** action remains a separate story sound; the engine does not guess whether you meant it as click feedback.

Players can open **Effects** in the game to choose device settings, full effects, fewer effects, or no effects, and to turn click sounds off. The device's reduced-motion preference is used until the player chooses otherwise. Fewer effects removes pointer trails and reduces click bursts and newly authored scene/screen particles; older unversioned particle effects keep their behavior. These choices do not disable puzzle actions, movement or arrival triggers. Authors can also add a **Settings Toggle** for **Click sounds** to a custom settings screen. Existing authored screens are not changed automatically.

Click sounds follow SFX volume. Feedback is bounded to 120 trail particles per second, 256 per click and four simultaneous click sounds, with a maximum of 25 audible click activations per second. Story sounds have their own limits. Blocked audio is discarded, never queued for a later click. For a sound set to play backwards, decoding is prepared ahead of use; if it is not ready yet, that click is silent rather than playing late.

**Saves and offline builds:** project files and archives retain the effects, per-use overrides, sound references and per-control choices. Artwork and audio travel with offline exports. Player preferences are stored separately from save slots. Loading, restarting or leaving a screen never replays an old pointer burst or click sound. Opening an old project does not enable these features or upgrade its particles.
