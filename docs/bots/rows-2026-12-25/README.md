Scorecard rows (`bot-report --suite=all --seeds=1,2 --seconds=180`, 14 parts), for comparing match by match; not for a landing.
The code under this commit is the code they were played on: lane B's gameplay round 1cb2bcc8d, nothing else.
- `control-1cb2bcc8d.json.gz`: all 368 matches, 75 maps (lane B's lead, 21:15 to 21:55 UTC 24 December, a quiet machine, four parts at once).
- `control-1cb2bcc8d-card.txt`: its card; all 20 limits held.
The arm beside it: `proto/bots-arm-nav-rows` (the same round with NAV-ESCAPE-BELOW fcf897775), the same 368 matches.
Match by match, control to arm, mean of 368 ± standard error: kills a minute 30.34 to 30.39 (+0.05 ± 0.18), stuck moments a match 64.2 to
62.5 (-1.7 ± 1.2), idle out of a fight 6.69 to 6.62 % (-0.07 ± 0.09), failed searches 226 to 156 a match (-70 ± 69); 68 matches the same.
Fewer stuck moments on 42 maps, more on 28, as many on 5. Better by most: Iron Tide TDM 1 (178 to 49), Jade Sanctum TDM 1 (162 to 36),
Vinefall Sanctum KOTH 2 (278 to 161). Worse by most: Glacier Line CTF 1 (92 to 215; one bot 70 times), Reactor TDM 1 (94 to 211; one bot
172 times), Iron Tide CTF 2 (91 to 182; one bot 76 times): single bots at one place, what JAM-SPOTS is for.
