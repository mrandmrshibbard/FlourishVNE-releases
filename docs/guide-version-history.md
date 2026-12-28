# Version History

Every time you save, Flourish keeps a copy of that version of your project. If you change something and wish you hadn't, even days later, you can look back, save an old version as a separate project, or put it back in place of your project.

Version history is kept by the Flourish desktop app, on your own computer.

## What's kept

- **A version each time you save** your project (Save, Save As…, or Ctrl+S).
- **The last 10 saves**, plus **one version a day for the last 14 days** (the last save of each day). Older ones are removed as new ones come in, so history never grows without end.
- **Saving without changes doesn't add a version.** If nothing changed since the last version, nothing new is kept.

Pictures, sounds and videos aren't copied for each version. They stay in one place and every version uses them, so history takes very little room.

> **Note:** very large projects (over about 60 MB of project text, usually because pictures are stored inside the project itself) aren't kept in history. Normal projects are far smaller.

## Open History

Click **Tools** at the top of the editor, then **History (older versions)**.

The **History** window lists the kept versions, **newest first**. Each one shows:
- **when** it was saved (the newest is marked **latest save**);
- **what changed** since the version before it, by kind, for example *Scenes: 2 changed, 1 new · Characters: 1 changed* or *Settings changed*. The oldest one says *The first version kept for this project.*

If the list says **No versions yet. One is kept each time you save.**, save your project once and open History again.

## Look at an old version safely: Save as a copy

**Save as a copy…** saves that version as a separate project file. Your open project doesn't change.

1. Click **Save as a copy…** next to the version.
2. Choose where to save the file and click **Save**.
3. You'll see **Saved a copy. Open it from the Project Hub.**

The copy is a project of its own (with the time in its title, like *My Story (Dec 9, 2026, 9:22 PM)*), so it never gets mixed up with your real project. If you decide to carry on in the copy and release it as an update, your players keep their saves. Open it to look around or to copy something back by hand, then close it.

This is the safest way to rescue one deleted scene or character: open the copy, export or note what you need, and rebuild it in your project.

## Go back: Restore

**Restore** puts that version in place of your open project.

1. Click **Restore** next to the version.
2. Flourish asks: **Put this version in place of your project? One Undo takes it back.**
3. Click **Restore it** (or **Cancel**).
4. You'll see **Restored the version from …. Undo takes it back.**

If you change your mind, press **Ctrl+Z** once and your project is back as it was before the restore.

The restored version is now your open project. **Save** to keep it. That save becomes a new version in History too, so the version you replaced is still there if you need it.

Versions saved by an older Flourish are upgraded the same way as opening an older project file, so they work in the current editor.

## Where history lives

- History is stored in Flourish's own data folder on your computer, not inside your project file.
- **Sharing or moving a project file doesn't take its history along.** The `.flourish` file has only the current version.
- In the Project Hub's **Storage** view, removing a project's media also deletes its history. Flourish shows how many older versions there are and tells you before it deletes them. **Remove all unused** leaves those projects out.

For a copy you can read anywhere, or send to someone, export your script (**[Export the Script](guide-script-export.html)**) or save a copy of the project file.

## Tips

- **Save often.** History only keeps what you save. Ctrl+S after each big change gives you more points to go back to.
- **Before a big change**, like deleting many scenes or a large find and replace, save first. Then you can always go back.
- **Undo first.** For a change you made a minute ago, Ctrl+Z is quicker. History is for going back further, or after you've closed Flourish.
- **Recovery copies are different.** If Flourish closes unexpectedly, it offers a recovery copy of your unsaved work. History is for versions you saved.

## Troubleshooting

**History says "History is kept by the Flourish desktop app."**
You're using Flourish in a browser. Version history needs the desktop app.

**A version I expected isn't there.**
Only the last 10 saves and one a day for 14 days are kept. A save with no changes doesn't add a version, and very large projects aren't kept.

**I restored by mistake.**
Press Ctrl+Z once. If you already saved, open History again: the version from before the restore is in the list.
