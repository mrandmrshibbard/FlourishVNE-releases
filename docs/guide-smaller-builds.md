# Make Your Game Smaller

A smaller game downloads faster, fits more easily on game stores and jam sites, and takes less room on players' computers and phones. When you build your game, Flourish can save your music, sounds and pictures in smaller formats for the built game. Your project itself never changes.

It's **off unless you turn it on**, so you decide each time whether the smaller size is worth a possible small loss of quality.

## Turn it on

1. Click **Build** at the top of the editor.
2. Choose the kind of build (desktop, web or Android) as usual.
3. Find the **Make the game smaller** section. It says **Only the built game changes. Your project stays as it is.**
4. Tick what you want to shrink (see below), and pick how small.
5. Build as usual.

Your choices are remembered for this project, so the next build uses them too. Untick them to build at full size again.

## Music and sounds

Tick **Make music and sounds smaller**. Then choose **How small**:
- **Best sound (a bit smaller):** keeps the sound very close to the original;
- **Smallest (still good sound):** saves more space; most players won't hear a difference.

Music and sounds are saved in a smaller format, made for games. **Each sound keeps its exact length**, so loops still loop smoothly and timing stays the same. They can lose a little quality, so listen to your game after building, especially quiet music and sounds with lots of high notes.

**Web games** use a format every browser can play, so their music and sounds shrink a little less than in desktop and Android games. The window reminds you: **Web games use a format every browser can play, so they shrink less.**

Videos aren't changed.

## Pictures

Tick **Make pictures smaller**. Then choose **Picture quality**:
- **No quality loss:** the pictures look exactly the same, pixel for pixel, just stored more efficiently;
- **Smallest (tiny quality loss):** saves more space, with a change so small it's hard to see, mostly on fine lines and see-through edges.

Still PNG pictures are saved as WebP, a format that's usually much smaller. **Animated pictures stay as they are**, and so do pictures that are already JPG or WebP.

## What happens when you build

- While building, you'll see **Making the game smaller: 12 of 40**.
- **The first build takes longer**, because every file is converted. Flourish remembers the converted files, so **later builds reuse the work** and are much faster. Only new or changed files are converted again.
- **A file is only replaced when it gets clearly smaller** (at least about 10%). Files that are already small are kept as they were.
- When the build is done, a short result shows what changed, for example:
  - **Music and sounds:** 13.6 MB → 7.9 MB
  - **Pictures:** already small, kept as they were

## How much smaller?

It depends on your files:
- **Music** saved as WAV or high-quality MP3 often shrinks to a half or a third.
- **Sounds** shrink a lot when they're WAV files; short sounds that are already small may be kept as they were.
- **Pictures** saved as PNG often shrink by a quarter to a half with No quality loss, and more with Smallest. Pictures that are already JPG or WebP aren't changed.

As an example, one of our sample games went from 289 MB to 233 MB, and its music from 13.6 MB to 7.9 MB on Smallest.

## Other ways builds are already smaller

You don't have to do anything for these:
- **Desktop builds leave out the languages your game doesn't use** for the built-in browser that runs the game. An English-only game is about 35 MB smaller on disk.
- **Unused files are left out.** Pictures, sounds and videos that nothing in your game uses aren't included. A demo also leaves out most of what only its missing scenes use. All pictures of your characters, gallery and chapter pictures, and what your common events use stay in, so keep that in mind if something should stay a surprise. If your game has scripts or plugins, everything stays in, because a script can use files that Flourish can't see.

## Tips

- **Build once without, once with,** and compare. If you can't hear or see the difference, keep the smaller settings.
- **Listen with headphones** after a Smallest build, especially to soft music.
- **For a game jam or a web game**, Smallest for both is usually a good choice.
- **Keep your originals.** Your project keeps the original files, so you can always build at full quality again.

## Troubleshooting

**The first build is slow.**
That's the conversion. The next build reuses it and is much faster.

**A sound sounds worse.**
Switch music and sounds to **Best sound**, or untick them, and build again.

**The result says "already small, kept as they were".**
Those files didn't get at least about 10% smaller, so Flourish kept the originals. That's normal for small sounds and JPG pictures.

**My game is still big.**
Videos aren't changed, and they're often the largest files. Make videos smaller before adding them to your project (shorter, smaller size, or a lower quality setting in your video tool).
