# Video Timeline Editor (Canvas Prototype)

A prototype editing tool for trimming the start/end of live-stream replay videos. Since long recordings (1-2 hours) need to be scrubbed at second-level precision, the entire timeline — thumbnails, tick marks, and handles — is rendered with **Canvas-based virtual scrolling** instead of DOM elements.

**[Live demo](https://prototypes-rust-two.vercel.app/editor)** · **[Write-up: building a video timeline with Canvas](https://blog-cattus.hashnode.dev/canvas-video-editor-en)**

## What this project covers

- **Canvas virtual-scroll timeline**: Renders hundreds to thousands of thumbnails and tick marks on Canvas instead of the DOM, repainting on `wheel` events by recalculating scroll coordinates rather than relying on native DOM scrolling — solving the reflow cost of a long, densely-populated timeline.
- **DOM interaction elements over Canvas**: The playhead and slider handles are real HTML elements (for simpler event handling), layered so they visually blend seamlessly with the Canvas-drawn background as a single surface.
- **Coordinate-to-time conversion**: Custom math to convert mouse drag coordinates, scrolled base coordinates, and slider handle position/width into precise second-level timestamps.
- **Playable range handling**: Computes intersections/differences across multiple trimmed ranges so only the edited sections are playable, automatically jumping to the next playable range when playback exits the current one.
- **Video state synchronization**: Handles real-world edge cases from syncing UI state with video decoding — timing issues around `timeupdate`/`seeked` events, and `currentTime` resets near `duration`.
- **Keyboard and input controls**: Fine-grained interactions including a time display with separate, validated hour/minute/second inputs, a numeric stepper, and media keyboard controls.

## Tech stack

- Angular 21 (Standalone Components, Signals)
- TypeScript
- Canvas API
- Vitest (unit tests)

## Running locally

```bash
npm install
npm start
```

Open `http://localhost:4200/editor`.
