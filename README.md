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