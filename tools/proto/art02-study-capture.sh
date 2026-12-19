#!/bin/sh
# PROTO art02-a / art03-a (proto/art02-study, never merged): every raw capture the sheets need, one browser at a time
# (waits while another Chromium runs on this machine). Needs the build served on 4894 (see art02-study-pictures.mjs).
#   CHROMIUM=<binary> sh tools/proto/art02-study-capture.sh <raw dir>
RAW=${1:-/tmp/art02a-raw}
P="node tools/proto/art02-study-pictures.mjs --out $RAW"
free() { while pgrep -f 'real/chrome-linux64/chrome --' > /dev/null; do sleep 2; done; }
BAND=j0,j1,j2,j3,s0,s1,s2,s3
WEAR=p0,p1,p2,p3,p4,l0,l1,l2,l3,l4
free; $P --houses $BAND --stops outside,door,inside
free; $P --houses s4,s5 --stops door,inside
free; $P --houses g1,g2 --stops room,inside
free; $P --houses $WEAR --stops outside,foot,inside
free; $P --map art02_study_cut --houses $BAND,s4,s5,g1,g2 --stops cut
free; $P --quality low --houses j0,j3,s0,s3 --stops door,inside
free; $P --quality low --houses g1,g2 --stops room
free; $P --quality low --houses p0,p3,p4,l0,l3,l4 --stops outside,foot
free; $P --quality low --size 844x390 --tag phone --houses j1,j2,j3,s1,s2,s3 --stops outside,inside
free; $P --quality low --size 844x390 --tag phone --houses g1,g2 --stops room
free; $P --quality low --size 844x390 --tag phone --houses p0,p2,p3,p4,l0,l2,l3,l4 --stops outside
free; $P --fine --houses j3,s3 --stops door
free; $P --fine --houses s4 --stops inside
free; $P --fine --houses g1,g2 --stops room
free; $P --fine --houses p1,p3 --stops foot
echo CAPTURE_DONE
