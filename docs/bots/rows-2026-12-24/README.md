Scorecard rows (`pnpm bot-report --suite=all --seeds=1,2 --seconds=180`), for comparing match by match; not for a landing.
- `joined-c19369643.json.gz`: all 368 matches of wip/play-round-next c19369643 (guards, mines, hunt, hill). `joined-card.txt` is its card.
- `main-adf661a1f-half.json.gz`: 199 of main's 368 (parts 0 to 14 of 28), the rest to follow.
`gunzip -k` first; then `node --experimental-transform-types idlewhy.mts main….json joined….json` pairs what both have.
