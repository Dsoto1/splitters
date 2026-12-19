#!/bin/sh
# PROTO art01-a round two (proto/art01-study, never merged): every capture of round two, then the sheets.
#   pnpm build && (cd packages/client && pnpm exec vite preview --port 4893 --strictPort --host 127.0.0.1 &)
#   CHROMIUM=<chrome> sh tools/proto/art01-study-r2.sh <raw dir> && node tools/proto/art01-study-sheets-r2.mjs <raw dir> docs/pictures
# r1: round one's silt and sand base (drawn through the swap). r2: this round. sb: silt candidate B. ae: the sand's
# darker neighbour #ae8650. c8: red clay as a 256 px tile over 8 m.
set -e
RAW=${1:-/tmp/art01a-r2-raw}
P="node tools/proto/art01-study-pictures.mjs --out $RAW"
R1='{"core.river_silt":"core.study_silt_r1","core.rippled_sand":"core.study_sand_r1"}'
SB='{"core.river_silt":"core.study_silt_b"}'
AE='{"core.rippled_sand":"core.study_sand_ae"}'
C8='{"core.red_clay":"core.study_clay_8m"}'
$P --quads jp,sp --tag r1 --swap $R1
$P --quads jp,sp --tag r2
$P --quads jp,sp --tag sb --swap $SB --stops near,far,overhead
$P --quads sp --tag ae --swap $AE
$P --quads jp --tag c8 --swap $C8
for v in r1 r2 ae; do
  case $v in r1) S="--swap $R1";; ae) S="--swap $AE";; *) S="";; esac
  $P --quads sp --quality low --tag low-$v $S --stops approach,overhead,near
  $P --quads sp --quality low --size 844x390 --tag phone-$v $S --stops approach,near
  $P --quads sp --quality low --size 390x844 --tag portrait-$v $S --stops approach
done
