# nail-art-studio

A 3D virtual nail art practice studio, built with Next.js, React, TypeScript, Tailwind CSS, three.js, React Three Fiber, Drei and Zustand.

![The studio with five different nail shapes on the display stand](docs/screenshots/studio-desktop.png)

## What works today

- Five procedurally generated 3D nails on a display stand, with a curved surface, real thickness, rounded edges and a glossy finish.
- Camera orbit, zoom (wheel or pinch), pan and reset.
- Nail selection, per-nail rotation, and Five-Finger and Single-Nail modes. Phones start in Single-Nail Mode.
- Nine nail shapes with live length, width, curvature, tip shape and thickness controls, plus "Apply to all".
- Undo and redo for shape edits (buttons, Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z).
- Seven stage backgrounds.

Painting, colours and finishes, decorations, textures, saving and export are not built yet. Their tabs and toolbar buttons are inert placeholders.

## Running it

You need Node.js 20.19 or newer and a browser with WebGL 2.

```sh
npm ci
npm run dev                      # development server on http://localhost:3000
npm run build && npm start       # production build
```

## Checks

```sh
npm run lint
npm run typecheck
npm test                         # unit tests (Vitest)
npx playwright install chromium  # once
npm run build && npm run test:e2e
```

The end-to-end tests run Chromium with software WebGL (SwiftShader), so they need no GPU.

## Layout

| Path | Contents |
| --- | --- |
| `src/lib/nail` | Pure nail outline and geometry functions |
| `src/store` | Zustand store: scene, nails, tools and history slices |
| `src/components/studio` | Editor shell and tool panel |
| `src/components/studio/scene` | 3D stage |
| `tests/unit`, `e2e` | Unit and end-to-end tests |

To add an undoable edit, pass a command with `apply` and `revert` to `execute` on the store.

All art is original and generated in code. Nothing is downloaded at runtime.
