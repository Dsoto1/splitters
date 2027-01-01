# Stone arches: the joints between the stones close (ARCH-SEGMENT-TABS)

An arch's stones stand 6 cm off the wall with 2.5 cm between them. The joints were open all the way down to the wall, so from
below each showed as a light tab at the arch's edge, and as a dotted line along the far side.

Now the plates of the arch's underside go on behind the stones, to 1.5 cm behind their faces, on every side of the wall that
carries stones. Every other plate stands 5 mm further back, so no two lie in one plane. No piece more, no draw more; nothing of
the collision changes. Where a wall block leaves a stone out (past its end or over its top), its plate stays the underside alone.

![Low, before on the left and after on the right: St. Jasper's chapel, from under the arch, its spring, from the nave, from the north](low.jpg)

![High, after, the same places](high.jpg)

From straight ahead the joints are now a fine line on Low and a shaded one on High; a darker joint would have darkened the whole
underside, which has the same material.

Tests: `archJoints.test.ts` (every arch style: closed behind the stones on both faces, red on the old code for all seven),
`archUnderside.test.ts` (the plates still cover the wall's steps and overlap at every joint).
