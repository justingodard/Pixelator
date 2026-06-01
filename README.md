# Pixelator

Pixelator is a Figma plugin that converts vector shapes into pixel-snapped geometry while preserving visual transforms such as rotation, flip, scale, and layout constraints.

It is designed to replace the original vector with a transformed, grid-aligned version without altering how the object appears on canvas.

## What it does

- Snaps vector paths to a pixel grid
- Rebuilds geometry as a new vector node
- Preserves:
  - Rotation
  - Horizontal / vertical flips
  - Scale
  - Constraints
  - Fills and strokes
  - Stroke weight and alignment
- Replaces the original node in place

The result visually matches the original, but with geometry aligned to your defined pixel logic.

## Requirements

- [Figma desktop app](https://www.figma.com/downloads/) (local development plugins cannot be imported from the browser)
- [Node.js](https://nodejs.org/) (LTS recommended) and npm

## Installation

Pixelator is not published to the Figma Community, so it is loaded as a local development plugin.

1. Clone the repository:

   ```bash
   git clone https://github.com/justingodard/pixelator.git
   cd pixelator
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Build the plugin. This compiles `code.ts` into the `code.js` that Figma runs:

   ```bash
   npm run build
   ```

4. In the Figma desktop app, open the menu and go to **Plugins > Development > Import plugin from manifest**, then select the `manifest.json` in the project folder.

Pixelator now appears under **Plugins > Development**.

## Usage

1. Select a vector shape on the canvas.
2. Run **Plugins > Development > Pixelator**.

The selected node is rebuilt as pixel-snapped geometry and replaced in place, with its transforms and styling preserved.

## Development

To rebuild automatically while editing the source, run a watch task in a separate terminal:

```bash
npm run watch
```

Re-run the plugin in Figma to pick up changes after each rebuild.

## Project structure

| File | Purpose |
| --- | --- |
| `code.ts` | Plugin source (TypeScript) |
| `manifest.json` | Figma plugin manifest |
| `package.json` | Scripts and dependencies |
| `tsconfig.json` | TypeScript compiler configuration |
