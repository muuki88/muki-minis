# Sky Bricks

An original brick-breaking game in which the player clears weather out of the sky, climbing the
atmosphere one level at a time.

## Language

### Playfield

**Cloud**:
The small cloud the player steers along the bottom of the sky.
_Avoid_: Paddle, bat, ship

**Ground**:
The strip below the sky where a finger rests, and where hints are shown.
_Avoid_: Footer, controls

**Sun**:
The ball that the Cloud keeps in the air. Several can be in play at once.
_Avoid_: Ball, projectile

**Brick**:
A piece of weather or debris blocking the sky. Every Brick is a Mist, a Storm or a Satellite.
_Avoid_: Block, tile (a tile is the published mini itself)

**Mist**:
A Brick that breaks on the first hit.
_Avoid_: Normal brick

**Storm**:
A Brick that cracks on the first hit and breaks on the second.
_Avoid_: Hard brick, two-hit brick

**Satellite**:
A Brick that never breaks and does not count towards clearing a Level.
_Avoid_: Wall, unbreakable brick

**Power-up**:
A falling reward that takes effect when the Cloud catches it.
_Avoid_: Capsule, bonus, drop

### Progress

**Level**:
One named layer of the atmosphere with a fixed arrangement of Bricks. It is cleared when no Mist or
Storm is left.
_Avoid_: Stage, round, world

**Loop**:
One pass through all Levels, from Ground Fog to Exosphere. Each Loop is faster than the one before.
_Avoid_: Lap, new game plus

**Run**:
Everything from the first launch until the last life is lost. It has one score.
_Avoid_: Game, session

**Session**:
The time the mini stays open, across any number of Runs. The best score lasts for one Session.
_Avoid_: Run

**Combo**:
The score multiplier earned by breaking Bricks without the Sun touching the Cloud.
_Avoid_: Streak, chain
