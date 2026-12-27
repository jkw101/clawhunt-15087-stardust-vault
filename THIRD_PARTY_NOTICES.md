# Third-Party Notices & Asset Provenance

## 1. Original Code, Level JSONs & Procedural Asset Provenance

All TypeScript source code, 60Hz swept-AABB precision platforming physics, 6 progressive stage layouts (`assets/levels/stage_01.json` through `stage_06.json`), Phaser 3 procedural texture routines (`proceduralTextures.ts`), WebAudio synthesized sound routines (`synthAudio.ts`), deterministic TAS verification suites, mutation runners, and playtest rubrics in this repository are **100% original works** authored specifically for the **Stardust Vault** benchmark.

- **Sprites & Tilesets**: Zero external `.png`, `.jpg`, `.webp`, `.svg`, or `.atlas` image files are bundled or fetched over the network. All player, tile, moving-platform, crumbling-block, spike, dash-crystal, checkpoint, portal, and particle textures are generated procedurally at runtime via Phaser `Graphics.generateTexture()`.
- **Audio Effects**: Zero external `.mp3`, `.wav`, or `.ogg` audio files are used. All sound effects (jump, wall-jump, 8-way dash, crystal recharge, block crumble, checkpoint chime, hazard death, and stage clear fanfare) are synthesized procedurally via the browser WebAudio API with silent headless fallback.
- **Level Data**: All 6 level JSON files (`stage_01.json`–`stage_06.json`) are original geometric layouts containing zero real-world user data, credentials, or personal information (PII).
- **License Grant**: Released under the [MIT License](./LICENSE), explicitly authorizing AI model training, evaluation, benchmarking, modification, and redistribution.

---

## 2. Open-Source Runtime & Development Dependencies

Every direct dependency declared in `starter/package.json`, `solution/package.json`, and `verifier/package.json` is an open-source package with permissive licensing:

| Package | Pinned Version | Declared In | License | Upstream Repository |
| :--- | :--- | :--- | :--- | :--- |
| `phaser` | `3.87.0` | `starter`, `solution` | MIT | https://github.com/phaserjs/phaser |
| `vite` | `6.2.0` | `starter`, `solution`, `verifier` | MIT | https://github.com/vitejs/vite |
| `vitest` | `3.0.9` | `verifier` | MIT | https://github.com/vitest-dev/vitest |
| `typescript` | `5.8.2` | `starter`, `solution`, `verifier` | Apache-2.0 | https://github.com/microsoft/TypeScript |

### Summary of License Compatibility
- `phaser`, `vite`, and `vitest` are distributed under the **MIT License**.
- `typescript` (compile-time typechecker devDependency only; not bundled in runtime output) is distributed under the **Apache License 2.0**.
- Zero GPL, AGPL, LGPL, CC-BY-NC, or proprietary packages are used anywhere in this repository.
