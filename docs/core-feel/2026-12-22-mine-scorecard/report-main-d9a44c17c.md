| Mode | Limit | Bound | This code | Main without |
|---|---|---|---|---|
| all | failed searches | at most 3% | 0.30% | 0.30% |
| all | no-route idle | at most 1% | 0.11% | 0.11% |
| all | frozen | at most 2% | 1.19% | 1.19% |
| all | spawn deaths | at most 8% | 1.31% | 1.31% |
| ctf | failed searches | at most 2% | 0.00% | 0.00% |
| ctf | no-route idle | at most 1% | 0.01% | 0.01% |
| ctf | idle out of a fight | at most 8% | 4.70% | 4.70% |
| ctf | stuck recoveries a bot-minute | at most 3.5 | 1.40 | 1.40 |
| ctf | idle spells of 10 s+ a match (not posts held) | at most 2.5 | 0.83 | 0.83 |
| ctf | captures a match | at least 0.45 | 1.20 | 1.20 |
| ctf | flag takes a match | at least 3 | 5.41 | 5.41 |
| koth | idle out of a fight | at most 8% | 5.47% | 5.47% |
| koth | hill held or contested | at least 25% | 74.29% | 74.29% |
| bomb | idle out of a fight | at most 14% | 11.75% | 11.75% |
| bomb | bomb plants a match | at least 0.2 | 0.77 | 0.77 |
| hostage | idle out of a fight | at most 16% | 11.37% | 11.37% |
| elim | round time (s) | at most 120 | 37.33 | 37.33 |
| forts | fort pieces built a match | at least 20 | 76.75 | 76.75 |
| tdm | idle out of a fight | at most 10% | 7.50% | 7.50% |
| tdm | kills a minute | at least 8 | 25.16 | 25.16 |

Matches here 368, there 368; the same without times: 368; different: 0; missing here: 0

| Times (ms a tick; the machine shared with nothing of ours) | median match | 95 % of matches under | slowest match |
|---|---|---|---|
| bot thinking, mean: this code | 0.79 | 1.63 | 2.20 (fernwood_moon bomb 2) |
| bot thinking, mean: main | 0.77 | 1.54 | 2.22 (fernwood_moon bomb 2) |
| whole tick, mean: this code | 1.79 | 4.21 | 4.94 (fernwood_moon ctf 1) |
| whole tick, mean: main | 1.74 | 3.98 | 4.84 (fernwood_moon koth 2) |
| whole tick, 95th percentile: this code | 4.54 | 8.45 | 10.84 (fernwood_moon ctf 1) |
| whole tick, 95th percentile: main | 4.32 | 8.01 | 10.32 (fernwood_moon koth 2) |
