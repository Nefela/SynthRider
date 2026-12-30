# SynthRider 🏎️⚡

Neon synthwave traffic racer for Android — a modern reimagining of the classic
**Brick Game "9999 in 1" Racing** handheld game. Smooth left/right steering, near-miss combos,
slipstream nitro, push-your-luck volt banking at checkpoints, roguelite perks, a garage with
upgrades, procedurally generated quests, random events (police chases, rain, tunnels…),
and a fully **procedural adaptive soundtrack** (Synthwave / Phonk / DnB) via Web Audio.

- 📐 **Design & mechanics (source of truth):** [`GAME_DESIGN.md`](GAME_DESIGN.md) — read this first (RU)
- 📋 **Status tracker:** [`PROGRESS.md`](PROGRESS.md)
- 🎯 Target device: Poco X7 Pro · min Android 8.0 · free, no ads, fully offline
- 🛠 Stack: TypeScript + Vite + Canvas2D + Web Audio, wrapped with Capacitor → APK

## Build (planned layout)
```
game/     web core (npm install && npm run dev)
android/  Capacitor project (gradlew assembleDebug)
scripts/  toolchain setup
```

Owner: [@Nefela](https://github.com/Nefela)
