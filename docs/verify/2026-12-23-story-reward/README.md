# The character a Story win shows (STORY-REWARD-NAME, 23 Dec 2026)

`wip/fix-rewards-reach` cb49c71b1 on main 124adc786, software rendering, 06:25 UTC. The `story` browser flow with the rewards
turned on (`&unlocks=1`): it reads the promised name in the Story list before Launch, wins the stage and compares the card.

- The list promises "Aztec Ziggy". The card reads "Aztec Ziggy" and shows that look's picture (card.jpg). Before, it named the
  character the look belongs to.
- What is unlocked is unchanged: the character with all its looks. Of the nine stage rewards only this one is such a look.
- The flow passes whole in 96 s, no page error.
