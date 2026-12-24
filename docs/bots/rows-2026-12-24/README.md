Scorecard rows (`pnpm bot-report --suite=all --seeds=1,2 --seconds=180`), for comparing match by match; not for a landing.
- `joined-c19369643.json.gz`: all 368 matches of wip/play-round-next c19369643 (guards, mines, hunt, hill). `joined-card.txt` is its card.
- `main-adf661a1f.json.gz`: main's 368.
- `eye-9d51445dd.json.gz`: the same with BOT-OWN-EYE-2 (wip/fix-bot-own-eye-2 92b1d043c on that main).
`gunzip -k` first; then `node --experimental-transform-types idlewhy.mts main….json joined….json` pairs what both have.
