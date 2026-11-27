# Ring Runner: Coastal Flight

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/gita-baru/flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/gita-baru/flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

An original offline browser flight game built for make.fun's **Make the
best flight game** bounty. You fly a small orange prop plane over a
coastal archipelago: take off from the island strip, thread a ten-ring
course over the bay, the ridge and the far island, watch the fuel gauge,
then bring her home and land before the tank runs dry.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # then open http://localhost:8080
```

No network, no build step, no libraries — plain Canvas 2D and WebAudio.

## Controls

- **Arrows / WASD** — pitch and roll
- **Shift / Ctrl** (or R / F) — throttle up / down
- **B** — brakes on the ground
- **C** — chase / cockpit camera
- **P** — pause
- Hold the **mouse** off-centre to steer gently

## How it flies

Throttle buys speed, speed buys lift, bank buys turn rate and costs
altitude. Below stall speed the nose drops; full throttle drinks fuel;
a hard arrival bends the airframe. Rings pay more flown clean and fast,
a smooth touchdown on the strip pays a bonus, and the fuel left in the
tank at shutdown is worth points — every sortie is a decision.

## Layout

- `main.ts` — the bounty entry program: copies `game/` and
  `screenshots/` to the output and writes the dossier.
- `game/` — the game itself (`index.html` plus `src/` modules: world,
  aircraft, camera, render, HUD, missions, audio, input).
- `screenshots/` — renders of the game taken by its maker.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see `LICENSE`.
