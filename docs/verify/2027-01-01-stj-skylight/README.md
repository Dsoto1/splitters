# St. Jasper's, the sky's light (STJ-LOOKS c): a prototype

Off. `?looks=sky` turns it on, in matches on St. Jasper's, on every preset. MapMaker is left out.

![Harlan Pryce's entrance on High: today on the left, with the sky's colour on the right; 13:00 above, 17:00 below](shade.jpg)

GPT's brief asked for a small HDR sky against today's reflection cube, and for the sky's diffuse light to be judged apart from its
reflections. So there were two trials.

## The sky's diffuse light: kept as a prototype

Today the sky light is white, whatever the sky. Now it takes half of the colour overhead (the map's sky has that colour already, and it follows
the time of day), evened out so that it is as bright as before. Shade gets cooler; what the sun lights stays warm.

- **Cost:** one light's colour. No draw, no picture, no shader. So no frame times were measured.
- **No double light under roofs:** nothing is added, the one sky light only changes colour; its brightness is the same. Under a roof the colour goes back to
  white within about a second, by a look straight up four times a second, as the indoor fill does. **Seen in a running match**
  (High, 17:00): out of doors the light is 0.90, 1.02, 1.16; in Pryce's hallway and in the chapel 1, 1, 1; out again as before. In software the
  easing takes several seconds, as it counts at most a quarter of a second for each picture; earlier sheets of the hallway were taken before it had ended.
- **Seen from outside**, a room through a door or window has the cooler light, for the eye stands in the open.
- **It is a matter of taste:** the cobbles and the stone in shade go from golden to grey, and the evening loses some of its gold.
- Leaning the light towards the sun's side of the sky was tried too: it darkened the shaded fronts by a tenth (73 to 66 of 255 at Pryce's entrance), and was dropped.
- Several players on one screen: the first view's roof decides for all.

## Reflections from an HDR sky: tried and dropped

![The same gun at 13:00, today and with a sun 30 times as bright in the cube, twice](hdr-sun.jpg)

A second cube, 64 pixels a side in half floats (about 0.3 MB), the same sky with the sun 30 times as bright, its smaller levels as the filter. Hard white spots on bare arms and
on the gun, with a halo; at 17:00 on a player who stands in a building's shadow too, for a reflection knows no shadow. The sun already gives these surfaces its own
shine, so it is there twice. They would also come and go as the gun moves, which Reduce flashing is there to prevent. Everything else looked the
same: the stone, plaster and boards aren't of the kind that mirrors the sky. Today's cube stays.

Software drawing, High, two times of day; the three looks were also seen together on Medium. Not checked: dusk and night, a real graphics card, a phone.
