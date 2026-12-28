# Character Layers, Expressions, and Poses

Build a character from complete images or separate pieces, give them different expressions and poses, and show those looks in a scene. No coding is needed.

## Start here

This guide uses the character editor's **New view**. Open **Characters**, select your character, and choose **Appearance**. If you see a **New view** button, click it to follow these instructions. Button names below use the English interface.

For your first character, follow **Complete character images**, then **Use your character in a scene**. If you have separate body, eye, mouth, or clothing images, follow **Separate character pieces** instead. Add poses after your expressions work.

## How layers, expressions, and poses fit together

| Part | What it does | Example |
| --- | --- | --- |
| **Layer** | Holds alternatives for one part of the character. An expression chooses one image or video from that layer, or None. | An Eyes layer contains Open, Happy, and Closed eyes. |
| **Expression** | Remembers which alternative is selected in each layer. It can include the face, clothing, accessories, or a complete character image. | Happy selects the body, happy eyes, a smiling mouth, and a blue shirt. |
| **Pose** | A version of the character: different artwork or placement for its pieces, and if you like its own layers, expressions and animations. | Side supplies sideways artwork; a Teen pose has its own body, eyes and walk. |
| **Base layer** | A layer at the back with one picture that every expression shows. A character that had a Base Sprite (an older way to add a body) gets one automatically. | A body that stays visible behind separate facial features and clothes. |

**Several layers can appear together. Several pictures in one layer are alternatives.** If eyes and a mouth must appear together, give them separate layers. If Happy and Sad are complete character pictures, put them in the same layer.

An expression is more than a face: it may store a complete look. Names are for your organization. Naming a pose **Happy** does not make it select an expression named Happy, and creating a pose does not capture the currently selected expression.

## Prepare your artwork

Use transparent PNG images for pieces that need to sit over other artwork. For easy alignment, export all pieces on the same canvas size, with the body and features in their intended places. Keep that size and alignment consistent across expression alternatives.

You can also use smaller, separately cropped pieces and arrange them in **Pose Studio**. These need more manual positioning. A picture with an opaque background may cover the pieces behind it.

For the examples below, use a character called **Luna**, expressions called **Neutral** and **Happy**, and an optional pose called **Side**. Substitute your own names and artwork.

## Complete character images

Use this approach when every file already contains the whole character, such as a neutral drawing and a smiling drawing.

1. Open **Characters** and click **Add Character**, or select an existing character you want to set up. Set their name to Luna.
2. Open **Appearance** and select the **Default** pose.
3. Your complete images will all go in one layer.
4. Under **Sprite Layers**, click **Add Layer**. Use the layer's pencil button to name it **Character image**.
5. Use **Upload** inside that layer to add your neutral image, then your happy image. You can upload directly here; a separate visit to Assets is unnecessary for these steps.
6. In **Expressions**, select the existing expression and use its pencil button to rename it **Neutral**. In the Character image layer, click the neutral image's thumbnail.
7. Click **Add** beside Expressions. **Click the new expression to select it**, then rename it **Happy**. Click the happy image's thumbnail.
8. Switch between Neutral and Happy. The preview should show the appropriate complete image each time.

Uploading a picture selects it for the expression you are currently editing. After uploading several alternatives, recheck each expression's selected thumbnail.

**A new expression starts with no layer pieces selected.** It does not copy the expression you were viewing. If its preview is empty, choose its image. With several layers, choose a piece for every layer that should be visible.

You now have a working character with expressions. You can use them in a scene immediately; named poses are optional.

## Separate character pieces

Use this approach when your art has separate body, clothing, eyes, mouth, hair, or accessory images.

### Create the layers

1. Open your character's **Appearance** area and select **Default**.
2. Click **Add Layer** for each part that must appear independently. Rename each layer with its pencil button.
3. Use **Upload** inside each layer to add that part's alternatives. Click a picture's name beneath its thumbnail to give it a useful name.
4. Make the body a layer too. Pick it in every expression so it stays behind the face and clothes.

Here is a small setup. The order shown runs from the back of the character to the front; adjust it for your artwork.

| Layer | Pictures inside it | Neutral expression selects | Happy expression selects |
| --- | --- | --- | --- |
| Body | Standing body | Standing body | Standing body |
| Clothes | Blue shirt, Red shirt | Blue shirt | Blue shirt |
| Eyes | Open eyes, Happy eyes, Closed eyes | Open eyes | Happy eyes |
| Mouth | Neutral mouth, Smile | Neutral mouth | Smile |
| Accessories | Glasses | None | Glasses, or None if unwanted |

Add separate Back hair and Front hair layers if hair must appear both behind the body and in front of the face.

### Choose an expression's pieces

1. Select **Neutral** in Expressions.
2. In each layer, click the thumbnail you want for Neutral. Choose **None** for unwanted accessories.
3. Add and select **Happy**. Choose its body, clothing, eyes, mouth, and accessories too.
4. Switch between the expressions and check the preview. Shared pieces such as the body still need to be selected in each expression.

The checkboxes beside layer names select layers for editing actions. **They do not control whether a layer appears in an expression.** Click its thumbnail or **None** to choose what appears.

### Keep layers tidy with folders

Tick the layers you want to group, type a folder name (or pick an existing one) in the bar that appears, and click **Put in folder**. The folder becomes a section of the layer list that you can fold away, rename, or **Take out** again. A folder's layers stay next to each other in the drawing order, so the list still reads back to front.

The Characters list has folders too: click 📁 on a character to move it into a folder (or make a new one), or drag it onto a folder.

### Put the pieces in the right order

In Appearance, the layer list runs **back to front**: pieces lower in the list draw over pieces above them. The up arrow moves a layer farther back; the down arrow moves it farther forward. The optional base sprite stays behind all layers.

**Pose Studio** lists pieces **front to back**, so its list reads in the opposite direction. Follow the list heading and the front/back tooltips when arranging pieces.

If selecting the mouth makes the eyes disappear, they may be alternatives in the same layer. Put them into separate layers so both can show. The thumbnail action **Give this sprite its own layer** can help reorganize imported artwork; afterwards, review all expressions because the moved piece is selected in each of them.

## Give the character another pose

A pose needs different artwork, placement, layer order, or hidden layers to look different. **Adding a name alone leaves it looking like Default.** Flourish does not draw a new viewing angle for you.

### Add a Side pose

1. Check that Neutral and Happy work in **Default** first.
2. Click **Add pose** and rename the new pose **Side** using its pencil button. The new pose is selected when added.
3. Confirm Side is highlighted and the note says you are editing Side.
4. A **Base** layer (from an older Base Sprite) is a piece like any other: give it sideways art as in the next step.
5. For each layer piece that needs sideways artwork, find its thumbnail. Click the small amber **!** badge to upload that piece's art for Side. Hover over the badge to read its explanation.
6. Repeat for the pieces used by each expression. For example, Open eyes and Happy eyes each need their own sideways drawing.
7. Compare **Neutral + Default**, **Happy + Default**, **Neutral + Side**, and **Happy + Side** in the preview.

For the complete-image setup, upload the neutral sideways drawing through the Neutral picture's pose-art badge, and the happy sideways drawing through the Happy picture's badge. Both remain alternatives in the same Character image layer.

**Selecting a different thumbnail edits the expression across all poses** (unless the pose has its own version of that expression; see below). To give Blue shirt a sideways drawing while keeping that outfit selected, upload Side artwork for the existing Blue shirt piece. Selecting Red shirt instead changes the expression's chosen shirt in Default and Side alike.

The layer's ordinary **Upload** tile creates a new alternative. While a named pose is selected, that new alternative initially has artwork only for that pose. Other poses cannot show it unless it also has suitable artwork. For another view of an existing piece, use its pose-art badge or the matching tool below.

### Add several pose pictures together

With Side selected, open **Match art by file name**, then drop or choose your files. Check each suggested destination. Set it to the correct layer piece, or choose **Skip this file**. Click **Add art** when the matches are correct.

Names help the tool suggest matches, but you choose the final destinations. This is also useful for replacing artwork already assigned to a pose.

### Understand Default and shared changes

| Your change | Where it applies |
| --- | --- |
| Choose a thumbnail or None for an expression | That expression in every pose, or only in this pose if it's the pose's own version. |
| Add artwork to an existing piece for Side | That piece in Side. Other poses keep their own art or use Default. |
| Edit Default artwork | Default and any poses still relying on that artwork. |
| Change layer order while Side is selected | Side's layer order. |
| Hide a layer in Side using Pose Studio | Side, across its expressions. |
| Delete a layer or an entire piece | The character as a whole, across expressions and poses. |

Missing pose artwork falls back to Default artwork, where available. Removing a piece's own pose artwork restores that fallback; it does not hide the layer. To hide something only in Side, use Pose Studio's **Hide in this pose** control.

### Give a pose its own layers, expressions and animations

A pose can be a whole version of the character, such as a growth stage with its own pieces, faces and walk cycle. Everything stays one character, so scenes, movement, clicks and particles keep working, and **Change Pose** switches it all at once.

- **Layers:** while a pose is selected, **Add Layer** makes a layer for that pose only. Every layer has a **Shows in** choice: **All poses**, or **Only** one pose. The layer list shows only what the selected pose has.
- **Expressions:** **Add** while a pose is selected makes an expression for that pose. To give a pose its own look for an existing expression, select it and click **Make a [pose] version**. While the character is in that pose, its version is used instead of the shared one with the same name. A pose whose layers are all its own needs an expression of its own. **Change Pose** first looks for one with the same name as the expression on show (for example "Base" in every pose). When there is none and that would leave none of the pose's own pictures on show, it uses the pose's first expression that shows one; the expression on show stays the same, so changing back restores the first pose. **Show Character** and **Change Character** follow the same rule. When a pose has pictures but no expression at all, the editor says so and **Add "…" to this pose** makes one. Until then the pose's pictures only show while an animation plays.
- **Animations:** open **Animations**. It works in the selected pose and shows it in the preview. **Make a [pose] version** gives the pose its own copy of an animation, with the same name, to change its frames and timing. Everything that uses that animation (walking, standing, Play Animation, blinking) uses the pose's version automatically. **Plays in** chooses all poses or one. An animation that belongs to one pose never plays in another: when something asks for it in a pose without its own version, nothing plays there.
- **Starting pose:** click **Make it the starting pose** to choose which pose **Show Character** uses when no pose is picked. The starting pose has a ★ in the pose list.
- **Import sprites:** while a pose is selected, everything you import goes into that pose. New layers, expressions and animations belong to it, and a picture added to a shared layer is that pose's art only. To add art to every pose, pick **Default** first. Importing more art later only adds to a character: expressions you already have keep their other pictures, and new ones start from how the character looks now.
- **Paste:** an animation pasted while a pose is selected belongs to that pose, and its rows land on that pose's layers with the same names. Pasted onto another character, its **On click** actions that acted on the first character act on the new one. When the new character has no animation, pose or expression with the same name, that action is left as it was and a notice says so.

Deleting a pose also deletes its own layers, expressions and animations. Flourish lists them and asks first. Expressions and animations that other poses share lose their picks and rows for those layers, too.

## Arrange pieces in Pose Studio

Open **Pose Studio** from Appearance when pieces need positioning, resizing, rotation, mirroring, or different overlap.

1. Select **Default** or the named pose you intend to edit at the top.
2. Use **Preview outfit** to choose an expression to inspect. Despite its label, this list contains your expressions. It changes the preview; it does not create a separate expression layout.
3. Select a piece on the canvas or in the list.
4. Under **Apply changes to**, choose **The whole layer** to position that layer's alternatives together, or **Just this piece** to adjust the selected picture individually.
5. Drag and resize the piece, or use **Across (X)**, **Down (Y)**, **Width**, **Height**, **Tilt**, and **Mirror**. Keep **Keep shape while resizing** enabled to preserve proportions when dragging a corner.
6. Adjust front/back order or, for a named pose, use **Hide in this pose** for layers that should disappear.
7. Check other expressions in Preview outfit, then click **Done** to apply your layout changes.

The percentage fields describe the piece's box **inside the character's sprite box**, not its position on the scene. For example, Width 50% gives the piece half the sprite box's width. Move the entire character on stage using scene command controls instead.

Layout edits affect every expression using that layer or piece in the chosen pose. A piece with its own layout takes priority over the whole layer's layout; if it does not follow a layer adjustment, select **Just this piece** and inspect its settings.

**Show unworn pieces** displays unused pieces faintly so you can arrange them. Those ghosted pieces are editing aids; they are not added to the expression. Untick it to make the preview easier to compare with your chosen expression. **Dim base** and the canvas zoom are also preview aids.

## Use your character in a scene

Open **Scenes**, select your scene, and add commands from the Command Palette. Select each command to edit its Properties Inspector. Put these commands one after another for this example.

### Show a character

Add **Show Character**. Choose Luna, an **Expression**, and a **Pose** if named poses exist. Leaving Pose as it is uses the character's starting pose. Choose the on-stage position and size. Start with an instant transition while checking the artwork; add a transition and duration once it looks right.

Choosing a speaker in **Dialogue** identifies who is talking. Use **Show Character** to put their sprite on stage.

### Change an expression

Add another **Show Character** for Luna and choose the new expression. Enable **Keep current position (expression change only)** to keep her where she already is. Also choose the pose you want: a Show Character command set to Default can return her to Default even after an earlier Change Pose.

For a straightforward expression change, leave **Per-layer overrides** on **Use preset**. Here, preset means the selected expression. Choosing a specific piece in this section takes priority over the expression for that layer.

### Change a pose

Add **Change Pose**, choose Luna, then Side. **Luna must already be on stage.** This command keeps her expression, outfit selections, and position while changing the artwork and layout supplied by the pose. If Side has its own layers, expressions or animations, they switch in too, and an expression with the same name keeps showing as Side's version.

Choose **Default (normal art)** in Change Pose to return to the default appearance. Use **Hide Character** when she should leave the stage.

### A complete practice scene

Set up Neutral, Happy, and Side using the earlier steps, then try this sequence:

| Order | Command | Settings or text | Expected appearance |
| --- | --- | --- | --- |
| 1 | Show Character | Luna; Neutral; Default; position of your choice | Neutral, facing forward. |
| 2 | Dialogue | Luna: "Hello!" | Holds the first look while the player reads. |
| 3 | Show Character | Luna; Happy; Default; Keep current position on | Happy, in the same place. |
| 4 | Dialogue | Luna: "I'm glad you're here." | Holds the happy look. |
| 5 | Change Pose | Luna; Side | Still Happy, now using sideways artwork. |
| 6 | Dialogue | Luna: "Shall we go?" | Holds the sideways look. |
| 7 | Show Character | Luna; Neutral; Side; Keep current position on | Neutral, still sideways. |
| 8 | Dialogue | Luna: "This way." | Holds the final look. |
| 9 | Hide Character | Luna | Removes Luna from the stage. |

The Dialogue commands give the player time to see each change. With automatic dialogue advance off, they wait for the player. Several appearance commands in a row with no dialogue or wait can run so quickly that you only notice the final result.

## Show a clickable merchant by chance

Use the same layered character setup for encounters. [The Courtyard walkthrough](dialogue-and-encounters.html) explains a complete example with screenshots.

1. In **Common Events**, create **Talk to merchant**. Set the trigger to **Called**, leave it enabled, and add a Dialogue command.
2. In the room scene, add **Show Character** near the start. Choose the merchant, expression, pose, position and transition.
3. Open **Chance & On click**. Expand and enable **Chance to appear**. Set **Chance** to **30%** and **Try again** to **Once per scene visit**.
4. Enable **On click** and choose **Talk to merchant**. Fill in any event inputs.
5. Set **Click label** to “Talk to merchant.” Use **Edit click area** if the artwork has empty margins.
6. Open **Try encounter**. **Show character** checks the art without rolling; **Try chance** tests the chance; **New visit** allows another visit's attempt. Exit the preview, then **Apply**.
7. In Test Play, click the merchant when present. The event returns to the waiting scene when finished. Leave for a different scene and return to try another visit.

For a button or key to place the merchant, add **Show Character** to its action list instead, review **Run in order**, and choose the same options. **Hide Character** removes them. These actions target the active scene. They do not create a character owned by a title menu or another screen.

The click area follows the sprite's movement, size, rotation and flips. One character still has one main sprite per scene; another Show updates it. **Keep if already shown** leaves an existing sprite alone without rolling.

A 30% chance can miss several visits in a row. A miss, or a success followed by Hide, uses that Show's once-per-visit attempt. **Every activation** allows a new eligible run to try again. False conditions do not use an attempt; each different Show has its own attempt.

Player saves keep the exact encounter. Screens set to restart cancel unfinished interactions. The [full guide](dialogue-and-encounters.html#save-and-return-safely) explains saving, retrying and preview controls.

## Try it in Welcome Onboarding

In the bundled demo, select **Alana**. Her **Date_idle**, **Date_close**, **Date_blush**, and **dressup** poses have their own artwork. You can practice in a separate test scene:

1. Add **Show Character** for Alana with **Expression: Idle** and **Pose: Date_idle**.
2. Add a Dialogue line.
3. Add **Change Pose** for Alana with **Pose: Date_close**.
4. Add another Dialogue line and run Test Play. Her base, clothing, and shoes should change to the closer view.

The demo also contains poses named **Bed** and **intro** without their own artwork or layout. Changing between them can therefore look unchanged.

Alana's **bed** and **Idle_headon** looks are stored as **expressions**, choosing complete pictures from Layer 3. To show the bed look, use **Show Character → Alana → Expression: bed**, with Pose set to Default for this example. Use Keep current position if she is already where you want her. The pose named Bed does not select the expression named bed.

## Check, save, and test

First compare your expressions and poses in Characters. Then select successive commands in the Staging Area: it shows the visual setup through the selected command, so selecting a later command may show a later look.

Run **Test Play** from the beginning of your practice scene and advance through every Dialogue line. Use the visible exit button to return to editing. Apply pending Pose Studio changes with Done and **save your project**. The character's layers, expression selections, pose art, and applied layouts are part of the project.

When ready to share, build a fresh game and test the same scene in that build. An older exported game does not update when you change the project.

## Troubleshooting

| What you see | What to check |
| --- | --- |
| A new expression looks just like another one. | New expressions start as a copy of the expression you were looking at. Select the new one, then change the pictures that differ. |
| Eyes disappear when you select a mouth. | They may be in the same layer. Pieces that appear together need separate layers. |
| A piece covers everything behind it. | Check its transparency and front/back order. A complete character picture can cover the Base layer. |
| Changing a thumbnail affects every pose. | Thumbnail choices belong to the expression. Upload pose-specific artwork for the same selected piece instead. |
| Change Pose does nothing visible. | Confirm the character is already shown, the correct pose is selected, and that pose has different artwork or layout affecting a visible piece. A name alone adds no visual change. |
| A piece disappears in other poses. | It may have been created with artwork only for one named pose. Add appropriate art for the other poses or Default. |
| The character returns to a previous pose. | Check the Pose field of the next Show Character command. |
| Changing expression leaves one piece unchanged. | Check Per-layer overrides on Show Character. Use preset lets the expression choose that layer. |
| A layer will not follow a Pose Studio adjustment. | Check whether its selected piece already has an individual layout, which takes priority. |
| Pose Studio shows extra transparent pieces. | Turn off Show unworn pieces. They are arrangement aids, not selected expression pieces. |
| Test Play seems to skip the appearance change. | Place a Dialogue line or wait after it. Check for a later appearance command, Hide Character, or a screen covering the scene. |

For related workflows, see [Feature Workflows](feature-workflows.html) or return to [Documentation Home](index.html).
