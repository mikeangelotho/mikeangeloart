interface DotPixel {
  x: number;
  y: number;
  col: number;
  tail?: boolean;
}

/**
 * 7x5 square dot-matrix right arrow (2x2px crisp squares on a 3px grid).
 * Subtle ambient left-to-right travelling pulse at rest; accelerates into a
 * kinetic cascade + rightward glide on parent `.group:hover` / `:focus-visible`.
 */
const ARROW_PIXELS: readonly DotPixel[] = [
  // Shaft (cols 0..6, row 2)
  { x: 0, y: 6, col: 0, tail: true },
  { x: 3, y: 6, col: 1 },
  { x: 6, y: 6, col: 2 },
  { x: 9, y: 6, col: 3 },
  { x: 12, y: 6, col: 4 },
  { x: 15, y: 6, col: 5 },
  { x: 18, y: 6, col: 6 },
  // Upper chevron arm
  { x: 12, y: 0, col: 4 },
  { x: 15, y: 3, col: 5 },
  // Lower chevron arm
  { x: 15, y: 9, col: 5 },
  { x: 12, y: 12, col: 4 },
];

export default function DotMatrixArrow(props: { class?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 14"
      width="20"
      height="14"
      fill="currentColor"
      shape-rendering="crispEdges"
      class={`dot-matrix-arrow inline-block shrink-0 overflow-visible ${props.class ?? ""}`}
    >
      {ARROW_PIXELS.map((pixel) => (
        <rect
          x={pixel.x}
          y={pixel.y}
          width="2"
          height="2"
          class={pixel.tail ? "dot-matrix-px dot-matrix-px--tail" : "dot-matrix-px"}
          style={{ "--px-col": String(pixel.col) }}
        />
      ))}
    </svg>
  );
}
