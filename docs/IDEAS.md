# Ideas for later

Ideas for the story and fights that are **not planned yet**. Nothing here is decided. When an idea
is picked up, it moves into `MVP.md` (as a milestone) and `STORY.md` (as chapters), and leaves this
file.

The rule for the story: do not change what is there, only add on.

## Book V: the last stand (after Homecoming)

**Idea:** the story ended in peace. The walls are built and all is good. Then comes a time skip, and
someone comes back for revenge, bigger than anything before.

- **Time skip.** Years after Homecoming. The son is older; the walls, towers and ballistae from
  Homecoming are finished. A peaceful opening, like the Golden City.
- **The enemy wants revenge.** Who is open: the Greeks, the dead, or both together (the Greeks
  bringing what the wizard left behind).
- **They bring giants and dragons.** Bigger than anything the player has fought.
- **The battle on the field.** The armies meet on an open field. A dragon burns the whole field and
  the giants break the line. The battle cannot be won: hold as long as you can, then retreat (like
  the Risen).
- **The evacuation.** The whole city leaves and flees to the mountains. This could be a cutscene, or
  a battle where the rear guard covers the carts and the people.
- **The narrow path.** In the mountains, they choose to fight in a narrow pass where numbers count
  for less (like Thermopylae). The giants still come.
- **The ending** is open.

### Dragon notes

- Use it **once**, and mostly in a cutscene. Fighting a flying boss does not suit the controls,
  which are built for soldiers in formation.
- One scene idea: the dragon burns a stretch of wall, then a ballista bolt from a tower brings it
  down. The ballistae from Homecoming pay off. Maybe Sigurd fires from his own crooked wall.
- Tie it to the Prologue's "dragon-headed boats". As a boy, Cassian feared dragons on the river;
  now there is a real one.
- Three sizes, smallest first:
  1. **Scene only:** the battle starts with fire on the field and fewer, hurt men. No new game rules.
  2. **Burning ground:** fire patches that hurt anyone inside. A small new rule in `/shared`, with tests.
  3. **Burning soldiers:** men on fire lose health over time and panic, and wells put them out. A new
     status-effect system.
- Today the game has fire and smoke (`client/src/campaign/battleSet.ts`), a cutscene system
  (`client/src/cinematic/`) and ballista models. The dragon model is new, built from the same
  chunky shapes as horses and longships.

### Giant notes

- A giant would be a new kind of unit in `/shared`: very high health, knocks several men over with
  one blow, and needs many men or spears to bring down.
- They suit the narrow pass: the player has to work out how to stop them (spears, rocks rolled
  down, ballistae dragged up the mountain).

### Open questions

- Who wants revenge: the Greeks, the dead, or both?
- Who rides the dragon, if anyone?
- How does the narrow path end: a win, a costly win, or a last stand?

## Other ideas from the same talk

- **The fallen legion returns.** At a last battle, the legionaries who *really died in this
  playthrough* come back to fight for Rome, read out by name like the campfire roll call. Could
  bring Cassian back with them. The body was burned on the pyre, so Cassian should not have
  secretly survived.
- **Cassian raised by the enemy.** A dark power raises him and his son must face him. He remembers
  and lays down his sword, like sparing Hrolf.
- **A dream chapter.** The son meets Anselm, Varro and Rufus in a misty afterlife.
- **Playable flashbacks:** young Hrolf when the Romans burn his village (the mirror of the
  Prologue), Varro's street fight where his son died, Jorgai's ride on the capital.
- **New fight types:**
  - **The feigned retreat:** the Mongols run, you chase, and you are surrounded. It teaches the
    player not to chase.
  - **Cannae:** a weak center and a trap from both sides.
  - **Horse archers in the desert:** like Carrhae; only tight shields survive.
  - **A river crossing.**
  - **A chariot race in the arena.**
