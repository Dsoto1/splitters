# MENU-STATUS-NARROW

`wip/fix-menu-status-narrow` 5f09696c0: the home screen with a long status line, before and after, at 390 x 844, 900 x 415 and 1280 x 720 (software drawing, pixel ratio 1).

## MENU-BUTTONS-REACH (`wip/fix-menu-status-narrow` c8d1d26ee)

- [reach-390x844.jpg](reach-390x844.jpg): a phone held upright, as it opens and after a finger drag. Before, the page
  did not scroll and Play, Rules and Edit a copy were off it.
- [reach-other-sizes.jpg](reach-other-sizes.jpg): 844x390, 1024x768 and 1280x720, unchanged.
- `newplayer`'s new check fails on the build before (six buttons and hints at 390x844) and passes on this one.
- Keyboard: Tab brings all three into view at all four sizes. Controller: on the home page it moves through the menu
  list only, so it never focuses the three, at any size, before or after this change.
- At 1024x768 the footer cuts Armory's lower half; its middle can still be reached. Not changed.
