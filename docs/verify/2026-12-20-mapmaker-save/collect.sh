#!/bin/bash
# For the last CI runs (2 pages), every attempt's perf (mapmaker) job: one line per gate attempt.
out=rows.tsv; : > $out
for page in 1 2 3; do
  gh api "repos/Dsoto1/splitters/actions/workflows/393200540/runs?per_page=50&page=$page" --jq '.workflow_runs[]|[.id,.head_branch,.head_sha[0:9],.run_attempt,.created_at]|@tsv'
done > runs.tsv
while IFS=$'\t' read -r id br sha att at; do
  for a in $(seq 1 $att); do
    gh api "repos/Dsoto1/splitters/actions/runs/$id/attempts/$a/jobs?per_page=100" --jq '.jobs[]|select(.name=="perf (mapmaker)")|[.id,.conclusion,(.runner_name//"")]|@tsv' 2>/dev/null | while IFS=$'\t' read -r jid concl runner; do
      log=$(gh api repos/Dsoto1/splitters/actions/jobs/$jid/logs 2>/dev/null)
      [ -z "$log" ] && continue
      n=0
      echo "$log" | grep -E "MAPMAKER_TIMES map=|MAPMAKER_TIMES_FAILED|runner speed:" | sed 's/^[0-9T:.Z-]* //' > job_$jid.txt
      grep "MAPMAKER_TIMES map=" job_$jid.txt | while read -r line; do
        n=$((n+1))
        ds=$(echo "$line" | grep -o 'design_save_ms=[^ ]*' | cut -d= -f2)
        gs=$(echo "$line" | grep -o 'gate_scale=[^ ]*' | cut -d= -f2)
        bench=$(echo "$line" | grep -o 'bench_ms=[^ ]*' | cut -d= -f2)
        printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n" "$at" "$id" "$a" "$br" "$sha" "$concl" "$ds" "$gs" "$bench" "$jid" >> $out
      done
    done
  done
done < runs.tsv
wc -l $out
