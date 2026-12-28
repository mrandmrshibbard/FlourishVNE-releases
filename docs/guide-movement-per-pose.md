# Movement in Each Pose

Characters can move: walk around on their own (**Wander on its own**) or move when the player presses keys (**Move with keys**). With **Moves in these poses**, you choose the poses a character moves in. In the others it stays still.

The classic example is a pet: an egg that stays put, then hatches into a baby that wanders around the room.

This guide also explains how walk and stand animations work when a character has more than one movement.

## Before you start

You need:
- a character with **poses** (for example *Egg* and *Baby*). See **[Character Layers, Expressions & Poses](character-poses-and-expressions.html)** to add poses;
- the character shown in a scene with **Show Character**;
- a **movement** for it in the scene's **Player controls**: **Wander on its own** or **Move with keys**.

Each pose can have its own animations, so a baby and an adult can walk differently. The character guide explains how to give a pose its own animations.

## Choose the poses it moves in

1. Open the scene, then its **Player controls**.
2. Select the character's movement (Wander on its own, or Move with keys).
3. Find **Moves in these poses**. It lists **Default** and each of the character's poses, all ticked to start with.
4. **Untick** the poses it shouldn't move in. For the pet: untick **Egg**.

The hint says: **Untick a pose to keep it still in that pose. Its walk and stand don't play there either.**

Now:
- while the character is in an unticked pose, it doesn't move: it doesn't wander, and the player's keys don't move it;
- its walk and stand animations for that movement don't play in that pose, so the egg doesn't try to "walk";
- as soon as it changes to a ticked pose, it starts moving again.

**Poses you add later start ticked.** If you add a *Teen* pose next month, it moves until you untick it.

If you untick every pose, the list warns: **Every pose is unticked, so it never moves.**

**Moves in these poses** only appears when the movement is for a particular character that has poses. It isn't there for the Player's Character (whoever the player picks), since that can be any character.

## Example: the egg that hatches

1. Make a character *Pet* with two poses, **Egg** and **Baby**. Give Baby a walk animation and a stand animation.
2. In the scene, add **Show Character** for Pet, in the **Egg** pose.
3. In the scene's **Player controls**, click **Wander on its own** and pick Pet under **Object**. Set how long it walks and rests, and draw an **Allowed area** along the floor.
4. Under **While it moves**, pick Baby's walk and stand animations.
5. Under **Moves in these poses**, untick **Egg**.
6. When it's time to hatch (after a timer, a click, or a variable reaching a number), add **Change Pose** for Pet → **Baby**.

Play it: the egg sits still. After Change Pose, the baby starts wandering, with its walk and stand animations.

## Several movements for one character

A character can have more than one movement. For example:
- a slow **Wander on its own** while it's happy, and a fast one while it's hungry (using **Conditions**);
- **Move with keys** in one pose and wandering in another.

Only the movements that are **on right now** play their walk and stand animations. A movement is off:
- while its **Conditions** aren't true, or
- while the character is in a pose that's unticked under its **Moves in these poses**.

So two movements never fight over which walk animation to show. Give each movement the animations it needs, and use Conditions and poses to decide which one is on.

## Tips

- **Hatching, growing up, transforming:** one movement per stage, each with its own poses ticked, is often the simplest setup.
- **Sleeping:** make a *Sleep* pose, untick it, and use Change Pose to put the character to sleep. It stays in its bed until it wakes.
- **Changing speed:** use **Change Movement Speed** for running or tiredness, instead of separate movements.

## Troubleshooting

**The character still moves in a pose I unticked.**
Check that it's really in that pose: a Change Pose command might run later than you expect. Use the test-play **Location** tool to see where the story is (see **[Test-Play Tools](guide-test-play-tools.html)**). Also check for a second movement that has that pose ticked.

**It doesn't move in any pose.**
Check **Moves in these poses**: if every pose is unticked, it never moves. Also check the movement's **Conditions**, and that the movement isn't stopped by a **Stop or Start Moving** command.

**The walk animation plays while it stands still, or the wrong one plays.**
Only movements that are on play their animations. Check each movement's **While it moves** animations, and which of them are on (Conditions and poses).

**Moves in these poses isn't there.**
The movement must be for a specific character, and that character must have at least one pose besides Default.
