# The Rail Light's switch

Split-screen session (lane B), 25 December 2026. The owner: "Give players an on/off control. Keep bot vision and behavior
unchanged." The light itself is the perf session's (`wip/rail-light`, docs/LOOK.md "The Rail Light").

- **Keyboard: 9.** P was the first idea; on the weapon range it opens the gun picker. The weapon categories end at 8, and
  an open menu's own 9 goes first. It can be changed in Options → Controls.
- **Controller: D-pad left held** (0.4 s, as prone), not aiming, only with the light on the gun in hand. A tap is the previous
  weapon as before, made when let go; aiming, the D-pad leans; with any other gun a hold switches weapons as before.
- **Touch: a Light button**, there only while the gun in hand has the light, lit while it is on. It stands under
  Dodge: above it, it covered the crosshair on small phones.
- **On by default, and it stays as you left it** through a respawn, a change of gun and the next match: kept on the device for each
  seat, and on a couch guest's record.
- **Off is off for everybody who looks.** The page sends one bit with every input, the host passes it on in one snapshot field
  (docs/MULTIPLAYER_PROTOCOL.md). A page or host that doesn't know it shows the light on. Nothing in the match reads it: bots
  play the same match tick for tick (`packages/client/test/lightSwitch.test.ts`). It doesn't count as a sign of life for the idle rule.
- **On screen:** "Light on" or "Light off" and its key by the rounds. Three and four players show it for the two seconds after a
  change; in a low window there is no room, and the news line says it.

[Pictures](rail-light-switch/switch.jpg), both branches joined: on and off with the keyboard and on a phone, and four players, the second with theirs off.
