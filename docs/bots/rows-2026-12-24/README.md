Scorecard rows (`pnpm bot-report --suite=all --seeds=1,2 --seconds=180`), for comparing match by match; not for a landing.
- `joined-c19369643.json.gz`: all 368 matches of wip/play-round-next c19369643 (guards, mines, hunt, hill). `joined-card.txt` is its card.
- `main-adf661a1f.json.gz`: main's 368.
- `eye-9d51445dd.json.gz`: the same with BOT-OWN-EYE-2 (wip/fix-bot-own-eye-2 92b1d043c on that main).
`gunzip -k` first; then `node --experimental-transform-types idlewhy.mts main….json joined….json` pairs what both have.
- `joined-dc19e0801.json.gz`: the second round of 24 December: 368 matches of 41a323662, with Express Lobby, Vinefall Sanctum, Fernwood Moon, Iron Maw,
  Neon Spire and Serene City (42 matches) from dc19e0801 (NAV-KEPT and the one-screen teams joined). Card: `joined-dc19e0801-card.txt`, all 20 limits held.
  368 pairs against `joined-c19369643`: idle out of a fight 6.86 to 6.84 % (-0.02 ± 0.22), frozen 1.17 to 1.13 % (-0.04 ± 0.07), stuck a bot-minute
  1.30 to 1.26 (-0.04 ± 0.05), kills a minute 30.46 to 30.26 (-0.21 ± 0.41). Hostage Rescue idle 14.87 to 13.05 % (-1.8 ± 2.4, ten matches).
  - Tick times in these rows are no use: other jobs ran beside them. Side by side, two runs of 60 s each, 2de376dc9 against dc19e0801: St. Jasper's 6.0/6.1
    to 6.4/6.3 ms, Sky Islands 1.8/1.8 to 1.7/1.9, Capitol Mall 5.3/5.1 to 5.4/5.3. No doubling; whether St. Jasper's is a little dearer: can't tell.
  - How vehicles are used was not compared by itself.
