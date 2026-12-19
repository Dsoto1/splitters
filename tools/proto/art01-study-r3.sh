#!/bin/sh
# PROTO art01-a round three (proto/art01-study, never merged): every capture of round three, then the sheets.
#   pnpm build && (cd packages/client && pnpm exec vite preview --port 4893 --strictPort --host 127.0.0.1 &)
#   CHROMIUM=<chrome> sh tools/proto/art01-study-r3.sh <raw dir> && node tools/proto/art01-study-sheets-r3.mjs <raw dir> docs/pictures
# c2: round two's clay (drawn through the swap). r3: this round (the fixture as it stands). The controls' courtyards
# (jt, st) are taken at the new silt stop for the silt comparison.
set -e
RAW=${1:-/tmp/art01a-r3-raw}
P="node tools/proto/art01-study-pictures.mjs --out $RAW"
C2='{"core.red_clay":"core.study_clay_r2"}'
$P --quads jp --tag c2 --swap $C2 --stops approach,near,far,overhead
$P --quads jp,sp,jt,st --tag r3
$P --quads jp --quality low --tag low-c2 --swap $C2 --stops approach,near,overhead
$P --quads jp,sp,jt,st --quality low --tag low-r3 --stops approach,near,overhead,silt
$P --quads jp --quality low --size 844x390 --tag phone-c2 --swap $C2 --stops approach,near
$P --quads jp,sp,jt,st --quality low --size 844x390 --tag phone-r3 --stops approach,near,silt
