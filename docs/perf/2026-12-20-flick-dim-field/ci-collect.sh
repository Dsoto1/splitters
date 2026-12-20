#!/bin/bash
# Field counts of every flicker moment in CI's e2e logs (first attempts, CI runs since 2026-12-19).
since=2026-12-19T00:00:00Z
: > runs.txt
for p in 1 2 3 4 5; do
  gh api "repos/Dsoto1/splitters/actions/runs?per_page=100&page=$p&created=>$since" --jq '.workflow_runs[] | select(.name=="CI") | "\(.id) \(.head_branch) \(.head_sha[0:9]) \(.created_at)"' >> runs.txt
done
: > field.tsv
while read id br sha at; do
  gh api "repos/Dsoto1/splitters/actions/runs/$id/attempts/1/jobs?per_page=100" --jq '.jobs[] | select(.name|test("^e2e")) | .id' 2>/dev/null > jobs.tmp || continue
  while read jid; do
    gh api "repos/Dsoto1/splitters/actions/jobs/$jid/logs" 2>/dev/null | grep -E "^.{29}flashing [A-Za-z0-9_]+ (on |off):" | cut -c30- | while read -r line; do printf "%s\t%s\t%s\t%s\t%s\n" "$id" "$br" "$sha" "$jid" "$line"; done >> field.tsv
  done < jobs.tmp
done < runs.txt
echo done $(wc -l < field.tsv)
