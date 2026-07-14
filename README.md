# Fathom

A browser-based maze chase game with fog-of-war sensing, three predator archetypes, and an asset-driven deep-sea presentation.

## Requirements

- Node.js (LTS recommended)
- npm

## Install

```bash
npm ci
```

## Development

```bash
npm run dev
```

Starts the Vite dev server.

## Production build

```bash
npm run build
```

Builds the static site into `dist/`.

```bash
npm run preview
```

Optional preview of the built output.

## Run and verify

1. Build: `npm run build`
2. Serve `dist/` from any static host (the app is fully path-relative).
3. Open in browser and use:
   - Arrow keys or **WASD**: move
   - **Space**: sonar pulse
   - **Shift**: release ink cloud
   - **Esc/P**: pause
   - **M**: mute/unmute

## Proof assets

Generate under `proof/`:

- `proof/title.png`
- `proof/gameplay.png`
- `proof/game-over.png`
- `proof/sonar.webm`
- `proof/hunt.webm`

The included files in the repository are produced from this build.
