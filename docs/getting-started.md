# FlourishVNE — Getting Started Guide

Welcome to **FlourishVNE**, a visual novel engine built for creators. This guide walks you through creating your first visual novel project from scratch.

---

## Follow a visual walkthrough

[The Courtyard walkthrough](dialogue-and-encounters.html) shows how to make a locked door, combine dialogue effects, and create a clickable merchant who appears by chance. Follow the setup steps in your own project. The example project is separate from the app.

## Table of Contents

1. [Launching Flourish](#1-launching-flourish)
2. [The Project Hub](#2-the-project-hub)
3. [Creating Your First Project](#3-creating-your-first-project)
4. [Understanding the Editor Layout](#4-understanding-the-editor-layout)
5. [Adding Your First Scene](#5-adding-your-first-scene)
6. [Adding Dialogue](#6-adding-dialogue)
7. [Uploading Assets](#7-uploading-assets)
8. [Setting a Background](#8-setting-a-background)
9. [Creating a Character](#9-creating-a-character)
10. [Showing a Character in a Scene](#10-showing-a-character-in-a-scene)
11. [Adding Player Choices](#11-adding-player-choices)
12. [Using Variables](#12-using-variables)
13. [Previewing Your Game](#13-previewing-your-game)
14. [Saving Your Project](#14-saving-your-project)
15. [Building & Exporting](#15-building--exporting)
16. [Keyboard Shortcuts](#16-keyboard-shortcuts)
17. [Next Steps](#17-next-steps)

---

## 1. Launching Flourish

**Desktop (Electron):** Run `Flourish(run_me).bat` or launch the executable (the rainbow icon).

**Browser:** Open the app in any modern web browser — no installation required.

When the program loads, you'll arrive at the **Project Hub**.

---

## 2. The Project Hub

The Project Hub is your home screen. From here you can:

- **Create New Project** — opens the New project window, where you name your project and pick its look
- **Import Project** — open a previously saved `.flourish` file
- **Recent Projects** — quickly reopen one of your last 5 projects
- **Music Player** — a dockable mini music player that runs in the background (click the speaker icon)

If this is your first time, you'll see a **Guided Tour** overlay that walks you through the editor in 7 steps. You can dismiss it and re-access it later from the Help menu.

---

## 3. Creating Your First Project

1. Click **Create New Project**
2. In the **New project** window, type a name (or leave it empty and name it later) and **pick a look** for your menus and text boxes. Each look shows a picture of its title screen and its text box in the game
3. Click **Create project**. You'll be taken into the main editor with a starter scene called "Scene 1"
4. The project automatically includes default UI screens (Title Screen, Save Screen, Load Screen, Settings Screen, Pause Menu), already in the look you picked

> **Tip:** The look isn't final. Change it any time with the **Themes** button in the **UI / Screens** tab.

> **Tip:** You can change your project's title, author, and description later in the **Settings** tab.

---

## 4. Understanding the Editor Layout

The editor has **8 main tabs** across the top. You can switch between them by clicking or pressing **Shift+1** through **Shift+8**:

| Tab | Shortcut | Purpose |
|-----|----------|---------|
| **Scenes** | Shift+1 | Build your story — add dialogue, commands, and scene flow |
| **Characters** | Shift+2 | Create and manage characters, sprite layers, and expressions |
| **UI Screens** | Shift+3 | Design menus, title screens, and in-game UI with a visual editor |
| **Assets** | Shift+4 | Upload and organize backgrounds, images, audio, and video files |
| **Variables** | Shift+5 | Create variables for tracking player choices, stats, and state |
| **Events** | Shift+6 | Build reusable command sequences (Common Events) callable from any scene |
| **Systems** | Shift+7 | Opt-in gameplay systems — the item registry, inventories, and shops |
| **Settings** | Shift+8 | Configure project settings, dialogue box styling, fonts, and build options |

> **Tip:** New to the inventory, shop, choice-styling, layering, and other advanced features? They each have a full walkthrough in the **Feature Workflows Guide** — start there once you're comfortable with the basics below.

### Header Toolbar

The toolbar at the top of every tab contains:

- **Home** button — return to the Project Hub
- **Save** button — save your project (Ctrl+S)
- **Undo / Redo** buttons (Ctrl+Z / Ctrl+Shift+Z)
- **Play** button — toggle the Live Preview
- **Keyboard Shortcuts** button (also available via **?** key)
- **Theme Selector** — switch between 6 editor color themes
- **Tools** menu — access Localization, Script Editor, Plugin Manager, and Help & Docs

> **Tip:** Right-click any tab to open it in a **separate window**. This lets you view multiple tabs side by side.

---

## 5. Adding Your First Scene

You start on the **Scenes** tab. The layout has three main areas:

- **Left panel — Resource Tree:** Your scene list and the Command Palette (color-coded command categories)
- **Center — Staging Area & Scene Editor:** The live preview on top, and the command timeline below
- **Right panel — Properties Inspector:** Edit the selected command's properties

### Creating a new scene

1. Look at the **Scenes** section in the left panel
2. Click the **+ (plus)** button next to the "Scenes" header
3. A new scene appears in the list — click on it to select it
4. You can rename it by double-clicking the scene name

### Copying, pasting, and selecting scenes and acts

In the **Scenes list**, click a scene or act name to select it. Selected rows have a blue outline. Click an act's arrow to show or hide its scenes.

| Action | Shortcut in the Scenes list |
|--------|-----------------------------|
| Add or remove a row from your selection | Ctrl+click (Cmd+click on Mac) |
| Select a range | Shift+click, or Shift+Up/Down |
| Move through rows | Up/Down; Home/End for the first/last row |
| Move focus without replacing your selection | Ctrl/Cmd+Up/Down |
| Add or remove the focused row | Ctrl/Cmd+Space |
| Select visible scenes, or acts and scenes outside acts (see below) | Ctrl/Cmd+A |
| Copy the selection | Ctrl/Cmd+C |
| Paste | Ctrl/Cmd+V |
| Delete the selection | Delete or Backspace |
| Clear the selection | Escape |
| Expand or collapse the focused act | Right/Left; Enter toggles it |

You can also use **Copy**, **Paste**, and **Delete** below the list, or right-click a selected row. **Selection & shortcuts** opens the quick help. Shortcuts affect scenes and acts while this list has focus; typing in a name or dialogue field keeps the usual text shortcuts.

To copy several scenes, select them and press **Ctrl/Cmd+C**. Then click the scene you want to paste after, or the act you want to paste into, and press **Ctrl/Cmd+V**. The copies join that destination act. Copying an **act** includes all its scenes, even when collapsed, and creates a new act on paste. You can select several acts together with **scenes outside acts**. Scenes inside acts are selected separately from act headings. Ctrl/Cmd-clicking an act clears individual selections inside acts; Ctrl/Cmd-clicking a scene inside an act clears selected act headings. Scenes outside acts can remain selected in either case. Shift ranges follow the starting row: a range starting on an act skips its child scene rows; a range starting on a scene inside an act skips act headings.

Copies keep their original order. A pasted act goes after the destination act's section, keeping the destination together. Connections between scenes copied together point to their copies; connections to scenes outside the selection still point to those original scenes. Shared characters, screens, variables, and media stay shared. Custom script text is copied as written, so review any scene references you typed into scripts yourself.

**Deleting an act keeps its scenes.** To remove its scenes too, select and delete those scene rows first, then delete the empty act. Review each deletion popup before confirming, especially if other parts of your story use the selected content. Flourish will not delete every scene in a project. **Ctrl/Cmd+Z** undoes a paste or confirmed deletion in one step.

**Ctrl/Cmd+A** follows the focused row: on a scene it selects all visible scene rows; on an act it selects all act headings and scenes outside acts. With no focused row it uses the act selection. Collapsed act headings can be selected; their scenes are included when copying or moving the act. Previously selected scenes stay selected if you collapse their act; check the selection count below the list or press Escape and select again.

Existing translations for the copied dialogue, choices, and phone text are copied too, including their review status. You can edit the new copies independently.

The scene/act clipboard belongs to this editor window and project; it does not transfer content between projects or windows and is cleared when the window closes. Pasted content is part of your project: save normally to keep it, and it is included in Test Play and built games. Copying and selecting alone do not change the project.

### Moving several scenes or acts by dragging

1. Select the scenes or acts you want to move with **Ctrl/Cmd+click** or **Shift+click**.
2. Drag the name of any selected row. Starting on an unselected row moves just that row.
3. Watch the blue marker and destination message, then release to move the selection.

- **Put scenes into an act:** drop the selected scenes onto the act's heading. They join the end of that section in their existing order. This also works for collapsed and empty acts; a collapsed destination opens after the move.
- **Place scenes precisely:** point at the upper or lower half of a scene row to place the selection before or after it. The moved scenes join that scene's act, if it has one.
- **Move acts:** select their headings and drag. Every selected act moves with all its scenes, including hidden scenes. Point in the upper or lower half of another act's entire section to place the selected groups before or after it. The blue line marks the destination. An act is never put inside another act; pointing at a scene inside an act places the moved groups outside that entire section.
- **Take scenes out of acts:** while dragging, use **Move to the end (outside acts)** below the list. The moved scenes become loose scenes. Dragged acts keep their own groups.
- **Move a mixed selection:** select acts together with scenes outside acts. The acts keep every scene inside them, and the scenes outside acts stay outside acts. Individual scene rows inside acts cannot be added to this mixed selection.

The selected content keeps its original scene order, regardless of the order you clicked the rows. Unselected scenes keep their relative order. An act that already appears in several places brings all its scenes when you drag its heading. **Empty acts can move anywhere between acts or scenes outside acts**, alone or together with populated acts. Their placement is saved with the project. Adding, pasting, or moving the first scene into an empty act keeps it at that position. Opening an older project keeps its existing layout until you choose to move something.

Hold the pointer near the top or bottom of the scrolling list to reach a farther destination. **Escape** cancels a drag. **Ctrl/Cmd+Z** undoes the entire move, including changes to act membership. Selection remains available after moving. Scene order affects how the story continues from one scene to the next, so use Test Play to check the result and save normally to keep it.

### Setting the start scene

Your project needs a **starting scene** — the first scene players see when they launch the game.

1. Go to the **Settings** tab (Shift+6)
2. Under **General**, find **Starting Scene**
3. Select your desired scene from the dropdown

---

## 6. Adding Dialogue

Dialogue is the core of any visual novel. Here's how to add it:

1. Make sure you're on the **Scenes** tab with a scene selected
2. In the **Command Palette** (bottom-left), find the **Story** category
3. **Drag** the **Dialogue** command into the **Scene Editor** (center-bottom area)
4. Click on the Dialogue command you just added — the **Properties Inspector** (right panel) will show its settings
5. Choose a **Speaker** (select a character or leave blank for Narrator)
6. Type your **dialogue text** in the text field
7. The **Staging Area** (center-top) will update in real-time as you edit

### Variable interpolation in dialogue

You can insert variable values into dialogue text using curly braces:

```
Hello, {playerName}! You have {gold} gold coins.
```

This will display the current values of the `playerName` and `gold` variables at runtime.

---

## 7. Uploading Assets

Before you can use backgrounds, character sprites, music, or sound effects, you need to upload them.

1. Go to the **Assets** tab (Shift+4)
2. Select a category on the left: **Backgrounds**, **Images**, **Audio**, or **Videos**
3. Click the **Upload** button (top-right) or **drag and drop** files into the asset area
4. Your assets will appear in the grid/list view
5. Use the **search bar** to find assets, or create **folders** to organize them

### Supported formats

| Type | Formats |
|------|---------|
| Images | PNG, JPG, JPEG, GIF, WebP, BMP, SVG |
| Audio | MP3, WAV, OGG, M4A, FLAC, AAC, WMA |
| Video | MP4, WebM, MOV, AVI, MKV |
| Fonts | TTF, OTF |

---

## 8. Setting a Background

1. Go to the **Scenes** tab
2. From the **Command Palette**, find **Scenes** → **SetBackground**
3. Drag it into your scene timeline
4. Click on the command
5. In the **Properties Inspector**, select an image (or video) from your uploaded backgrounds
6. Choose a **transition** (fade, dissolve, etc.) and set the **duration**
7. The Staging Area will preview the background immediately

---

## 9. Creating a Character

For a complete walkthrough with both whole-character images and separate body, eye, mouth, and clothing pieces, see [Character Layers, Expressions & Poses](character-poses-and-expressions.html).

### Step 1: Create the character

1. Go to the **Characters** tab (Shift+2)
2. Click the **+ Add Character** button
3. Enter the character's **name**
4. Set the **name color** (used on the dialogue nameplate)

### Step 2: Add layers and artwork

Flourish uses a **multi-layer sprite system**. Each layer represents a compositable part of the character (e.g., body, eyes, mouth, hair, outfit).

1. Open **Appearance** in the character editor's **New view** and select the **Default** pose
2. Click **Add Layer**
3. Name the layer (e.g., "Body", "Eyes", "Mouth")
4. Use **Upload** inside each layer to add its image or video alternatives directly from your computer

> **Simple characters:** If your character uses complete images, make one layer called "Character image" with a picture for each look. Pieces that appear together, such as eyes and a mouth, belong in separate layers.

### Step 3: Create expressions

An expression remembers which picture to show in each layer. A pose supplies another stance or angle using its own artwork or layout.

1. Find **Expressions** in Appearance
2. Click **Add**, select the new expression, and rename it with its pencil button (e.g., "Happy")
3. Click the wanted thumbnail in each layer, or **None** for a layer you want hidden. New expressions start with no pieces selected.
4. The **Character Preview** on the left will show the composited result

For another stance or angle, click **Add pose** and give it its own artwork or arrange its pieces in **Pose Studio**. A pose name alone uses Default and may look unchanged. Follow the dedicated guide before editing poses: expression choices are shared across poses.

### Step 4: Style (optional)

1. Open **Dialogue & Voice**
2. Set a custom **Dialogue Font** for this character (family, size, weight, italic)

---

## 10. Showing a Character in a Scene

1. Go to the **Scenes** tab
2. From the **Command Palette**, find **Characters** → **Show Character**
3. Drag it into your scene timeline
4. In the **Properties Inspector**:
   - Select the **Character**
   - Choose an **Expression** (e.g., "Happy")
   - Choose a **Pose** if you have created named poses
   - Set the **Position** (left, center, right, off-left, off-right, or custom X,Y%)
   - Choose a **Transition** (fade, slide, dissolve, etc.) and **Duration**
5. The character will appear in the Staging Area

To change expression, add another **Show Character**, select the new expression and intended pose, and enable **Keep current position** when appropriate. Use **Change Pose** for a character already on stage to change stance while keeping the current expression. To remove a character, use **Hide Character**.

Place a **Dialogue** line between appearance changes so the player can see each look. The [character guide's practice scene](character-poses-and-expressions.html#use-your-character-in-a-scene) shows a complete sequence.

---

## 11. Adding Player Choices

Choices let players make decisions that affect the story.

1. From the **Command Palette**, find **Story** → **Choice**
2. Drag it into your scene timeline
3. In the Properties Inspector, you'll see a list of choice options
4. For each option:
   - Enter the **display text** (what the player sees)
   - Add one or more **actions** (what happens when they click):
     - **JumpToScene** — go to a different scene
     - **JumpToLabel** — jump to a label in the current scene
     - **SetVariable** — change a variable value
     - **GoToScreen** — show a UI screen
     - And more (14 action types total)
   - Optionally add **conditions** so the choice only appears when certain variables are set

### Using Labels for branching

Instead of creating separate scenes for every branch, you can use **Labels**:

1. Add a **Label** command in your scene (Story → Label) and name it (e.g., "path_a")
2. In a Choice action, set **JumpToLabel** → "path_a"
3. The story will jump to that label's position in the scene

---

## 12. Using Variables

Variables track player state — names, stats, flags, choices, and more.

### Creating variables

1. Go to the **Variables** tab (Shift+5)
2. Click **Add Variable**
3. Set the **name**, **type** (String, Number, or Boolean), and **scope**:
   - **Local** — resets when the scene changes
   - **Global** — persists across scenes within a playthrough
   - **Persistent** — survives across play sessions (e.g., CG gallery unlocks)
4. Set a **default value**

### Using variables in scenes

- **SetVariable command** — set, add, subtract, or randomize a variable
- **Conditions** — any command can have conditions that check variable values (10 operators: ==, !=, >, <, >=, <=, is true, is false, contains, startsWith)
- **Dialogue text** — insert values using `{variableName}` syntax
- **Choice conditions** — show/hide choices based on variables

### Finding where a variable is used

Click a variable in the Variables tab and use the **Usage Tracker** to see every command, condition, UI element, and dialogue line that references it.

---

## 13. Previewing Your Game

The **Live Preview** (Staging Area) shows your game in real-time as you edit.

### Quick preview

The staging area at the top of the Scenes tab always shows the current scene state. Click on any command in the timeline to see it rendered instantly.

### Move and resize on the stage

Click a text, picture, button or hot spot on the stage to select it. It gets a blue outline and a handle on each corner.

- **Move:** drag it, or use the arrow keys (hold **Shift** for bigger steps).
- **Resize:** drag any corner. The opposite corner stays where it is. Hold **Shift** to keep the shape. The size shows above it while you drag.
- **Turn:** drag the round grip below it. Hold **Shift** to turn in 15° steps. Characters have their grip near the top and turn around their feet.
- **Undo:** one Undo puts back a whole resize, a whole turn, or a quick run of arrow-key nudges.

### Full play mode

1. Click the **Play** button in the header toolbar (or toggle it)
2. The game will start from the beginning of the current scene
3. Click to advance dialogue, make choices, and interact with the game
4. Use the in-game controls:
   - **Skip** — fast-forward through dialogue
   - **Auto** — auto-advance dialogue at a configurable speed
   - **History/Backlog** — view past dialogue
   - **Settings** — adjust volume, text speed
   - **Save/Load** — save and load game state (desktop only, 10 slots)

---

### Player controls

Open **Player controls** in scene settings or screen properties. Use **Add key action** for an action on press/release, or **Move with keys** to move a shown character, image or placed video. In-Game UI also offers key actions shared across gameplay. Controls are optional; opening an older project changes nothing.

Choose WASD, arrow keys or custom keys. Movement defaults to 240 game pixels/second and stays inside the game view; expand **Allowed area** to draw a smaller rectangle. The canvas is for editing. **Try controls** runs an isolated sample with temporary saves; click the game to give it input. **Exit preview**, **Restart** and **Reset sample** are visible even in fullscreen, and exiting restores editor focus.

For touch play, enable **Show touch pad**. To place controls yourself, add a **Player Controls** element to a screen, choose Direction pad or Action button, and select the control it should use. Keep each button at least 44 pixels wide and tall. For example, link an Action button to your Open door key action.

The top screen gets input first. Modal screens block controls beneath them; Click Through screens pass on unused keys. Key actions take priority over movement using the same key. Pause menus, typing and focused widgets retain their own input. **Check controls** in Test Play explains inactive controls and can open their settings.

Player movement never changes authored positions. Player saves resume positions; screens set to restart still reset. See [Point-and-Click Puzzles](point-and-click-puzzles.html) for complete keyboard, touch and door examples.

To react when a moving object reaches a doorway, add a Hot Spot and choose **When a player-controlled object enters**. Select an object on the same scene or screen, choose **Every entry** or **Once per visit**, then add its actions. **Try with outlines** shows the detection area. See the [arrival-hotspot tutorial](point-and-click-puzzles.html#trigger-a-doorway-by-moving-into-it).

---

## 14. Saving Your Project

### Manual save

- Click the **Save** button in the header, or press **Ctrl+S**
- The first time, choose where to keep your `.flourish` project file. After that, Save writes to the same file
- Ctrl+S also works while you're typing, and in separate editor windows. In a studio or the Script editor it keeps the work you're doing there, so press it again afterwards to save the project

### Auto-save

- Flourish keeps a copy of your unsaved work in the background
- If the app closes unexpectedly, the Project Hub offers that copy the next time you start
- If you open the project file instead, the unsaved copy isn't lost. A message says so, and you'll find it in the Project Hub under **Recovery copies**

### Opening a copy of a project

When you open a copy of a project you already have in Flourish (a duplicated file, or one saved under another name), Flourish keeps the two apart, so working on one never changes the other. It also asks: **Is this still the same game?**

- **Yes, the same game**: pick this when you're carrying on with your game in the copy. Players keep their saves when you release it as an update
- **No, a new game**: pick this when the copy is the start of something else. It gets saves of its own

You can change the answer later in **Settings**, under **Project info**.

### Import/Export

- **Export**: Your project is saved as a `.flourish` file (a ZIP containing JSON data and embedded assets)
- **Import**: Open any `.flourish` file from the Project Hub

---

## 15. Building & Exporting

When your game is ready to share:

1. Go to the **Settings** tab (Shift+6)
2. Scroll down to find the **Build** section, or look for the Build panel
3. Choose your build target:
   - **Web (HTML)** — a single HTML file you can host anywhere or upload to itch.io
   - **Desktop (EXE)** — a standalone Windows executable
   - **Installer** — an NSIS installer with desktop shortcut
4. Click **Validate** to check for missing assets or broken references
5. Click **Build** and wait for the progress indicator
6. Download your built game

> **Tip:** For itch.io, use the Web build — it generates an itch.io-ready ZIP package.

---

## 16. Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Shift+1 through Shift+6 | Switch tabs (Scenes, Characters, UI, Assets, Variables, Settings) |
| Ctrl+S | Save project |
| Ctrl+Z | Undo |
| Ctrl+Shift+Z / Ctrl+Y | Redo |
| Ctrl+C | Copy selected scenes/acts when the Scenes list has focus; otherwise copy selected commands |
| Ctrl+V | Paste scenes/acts when the Scenes list has focus; otherwise paste commands |
| Ctrl+D | Copy the selected commands right below (a branch with everything in it). In the Scenes list it copies the selected scenes or acts, and in Characters the open character |
| Ctrl+K | Go to the command search from anywhere. Type a few letters and press Enter to add the command |
| Ctrl+A | Select visible scenes, or acts and scenes outside acts according to the focused row; select all commands in the command editor |
| Delete / Backspace | Delete the selected scene/act rows while the Scenes list has focus |
| Delete | Delete selected commands in the command editor |
| Esc | Deselect / close panels |
| ? | Show keyboard shortcuts panel |
| Click | Select command |
| Shift+Click | Range select commands |
| Ctrl+Click | Toggle select commands |

Use **Cmd** in place of **Ctrl** for scene/act selection, copy, paste, and undo on Mac. See [Adding Your First Scene](#5-adding-your-first-scene) for the full scene and act selection guide.

---

## 17. Next Steps

Now that you've created your first scene, here are the next things to explore:

- **UI Screens** — customize your title screen, save/load screens, and pause menu in the UI tab
- **Audio** — add background music (PlayMusic) and sound effects (PlaySoundEffect) to your scenes
- **Video** — embed cutscenes or animated backgrounds with the PlayMovie command
- **Screen Effects** — add dramatic flair with ShakeScreen, FlashScreen, TintScreen, PanZoomScreen, and 6 overlay effects (rain, snow, sunbeams, etc.)
- **Custom particles** — open Systems → Particle effects to create reusable sparks, dust or static image effects. Use Try effect, then link one from Spawn Particles. See [the particle walkthrough](point-and-click-puzzles.html#add-a-custom-particle-effect). Existing effects change only when you explicitly upgrade them.
- **Templates** — browse the Template Gallery in the Settings tab for pre-built systems (character creator, shop, combat, etc.)
- **Scripting** — write custom JavaScript logic via Tools → Script Editor
- **Localization** — translate your game into multiple languages via Tools → Localization
- **Branching** — use the **Branch** command to play some commands only when a condition is met. You can give each branch a color, and put one inside another

For detailed workflow guides covering multi-step features, see the **Feature Workflows Guide**.

- **Pointer effects and click sounds** — choose trails, bursts and a click sound in In-Game UI → Mouse Pointer. Try them in the sample; players can adjust motion and click sounds through Effects. See [the walkthrough](point-and-click-puzzles.html#add-pointer-effects-and-click-sounds).
