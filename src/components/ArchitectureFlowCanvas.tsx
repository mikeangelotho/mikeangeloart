import { For, createEffect, onSettled } from "solid-js";
import type { SystemArchitecture } from "~/content/content-model";

interface NodeRect {
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
  detail: string;
}

interface HorizontalFlowLayout {
  width: number;
  height: number;
  rows: NodeRect[][];
}

const FONT_LABEL = '500 12px "Geist Mono", ui-monospace, monospace';
const LINE_H = 16;
const PAD_X = 12;
const PAD_Y = 12;
const NODE_PAD_X = 8;
const NODE_PAD_Y = 8;
const MIN_NODE_H = 34;
const GAP_X = 18;
const GAP_Y = 20;

function wrapLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || (words.length === 1 && words[0] === "")) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function computeLayout(
  ctx: CanvasRenderingContext2D,
  architecture: SystemArchitecture,
  width: number,
): HorizontalFlowLayout {
  const safeWidth = Math.max(240, Math.floor(width));
  const steps = architecture.steps;
  if (steps.length === 0) {
    return { width: safeWidth, height: PAD_Y * 2 + MIN_NODE_H, rows: [] };
  }

  // Keep everything on one compact horizontal row on desktop/tablet;
  // break into 2 per row on narrow mobile screens so labels stay legible.
  const maxCols = safeWidth < 430 && steps.length > 2 ? 2 : steps.length;
  const rowsData: typeof steps[] = [];
  for (let i = 0; i < steps.length; i += maxCols) {
    rowsData.push(steps.slice(i, i + maxCols));
  }

  ctx.font = FONT_LABEL;
  const innerW = safeWidth - PAD_X * 2;
  const rows: NodeRect[][] = [];
  let cursorY = PAD_Y;

  for (const rowSteps of rowsData) {
    const cols = rowSteps.length;
    const totalGaps = Math.max(0, cols - 1) * GAP_X;
    const nodeW = Math.floor((innerW - totalGaps) / cols);
    const textMaxW = Math.max(48, nodeW - NODE_PAD_X * 2);

    const wrapped = rowSteps.map((step) => wrapLabel(ctx, step.label, textMaxW));
    const maxLines = Math.max(1, ...wrapped.map((lines) => lines.length));
    const rowH = Math.max(MIN_NODE_H, NODE_PAD_Y * 2 + maxLines * LINE_H);

    // Center row horizontally if integer division left a few extra pixels
    const usedW = nodeW * cols + totalGaps;
    const startX = PAD_X + Math.floor((innerW - usedW) / 2);

    const rowRects: NodeRect[] = rowSteps.map((step, colIdx) => ({
      x: startX + colIdx * (nodeW + GAP_X),
      y: cursorY,
      w: nodeW,
      h: rowH,
      lines: wrapped[colIdx],
      detail: step.detail,
    }));

    rows.push(rowRects);
    cursorY += rowH + GAP_Y;
  }

  const height = cursorY - GAP_Y + PAD_Y;
  return { width: safeWidth, height, rows };
}

export default function ArchitectureFlowCanvas(props: {
  architecture: SystemArchitecture;
  active?: boolean;
}) {
  let containerRef!: HTMLDivElement;
  let canvasRef!: HTMLCanvasElement;
  let renderFn: (() => void) | undefined;

  onSettled(() => {
    const ctx = canvasRef.getContext("2d");
    if (!ctx) return;

    let isDark = document.documentElement.classList.contains("dark");
    let layout: HorizontalFlowLayout | null = null;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const draw = () => {
      if (!layout) return;
      const { width, height, rows } = layout;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const fg = isDark ? "255, 255, 255" : "17, 17, 17";
      const nodeFill = isDark
        ? "rgba(8, 8, 8, 0.9)"
        : "rgba(255, 255, 255, 0.94)";

      // Subtle static micro-square dot grid
      const pitch = 12;
      ctx.fillStyle = `rgba(${fg}, ${isDark ? 0.075 : 0.07})`;
      for (let gx = 6; gx < width - 3; gx += pitch) {
        for (let gy = 6; gy < height - 3; gy += pitch) {
          ctx.fillRect(gx, gy, 1, 1);
        }
      }

      // Draw horizontal connectors within each row & orthogonal return connectors between rows
      for (let r = 0; r < rows.length; r += 1) {
        const row = rows[r];

        for (let c = 0; c < row.length - 1; c += 1) {
          const from = row[c];
          const to = row[c + 1];
          const x1 = from.x + from.w;
          const x2 = to.x;
          const cy = Math.floor(from.y + from.h / 2);

          // Horizontal stem
          ctx.strokeStyle = `rgba(${fg}, 0.28)`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x1 + 2, cy + 0.5);
          ctx.lineTo(x2 - 5, cy + 0.5);
          ctx.stroke();

          // Output square port
          ctx.fillStyle = `rgba(${fg}, 0.42)`;
          ctx.fillRect(x1 - 1, cy - 1, 3, 3);

          // Right-pointing geometric arrowhead
          const tipX = x2 - 1;
          ctx.fillStyle = `rgba(${fg}, 0.52)`;
          ctx.beginPath();
          ctx.moveTo(tipX, cy + 0.5);
          ctx.lineTo(tipX - 5, cy - 3);
          ctx.lineTo(tipX - 5, cy + 4);
          ctx.closePath();
          ctx.fill();
        }

        // Stepped connector from last node of row r to first node of row r + 1 (narrow screens)
        if (r < rows.length - 1) {
          const lastNode = row[row.length - 1];
          const nextFirst = rows[r + 1][0];
          const startX = Math.floor(lastNode.x + lastNode.w / 2) + 0.5;
          const startY = lastNode.y + lastNode.h;
          const endX = Math.floor(nextFirst.x + nextFirst.w / 2) + 0.5;
          const endY = nextFirst.y;
          const midY = Math.floor((startY + endY) / 2) + 0.5;

          ctx.strokeStyle = `rgba(${fg}, 0.28)`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(startX, startY + 1);
          ctx.lineTo(startX, midY);
          ctx.lineTo(endX, midY);
          ctx.lineTo(endX, endY - 5);
          ctx.stroke();

          ctx.fillStyle = `rgba(${fg}, 0.52)`;
          ctx.beginPath();
          ctx.moveTo(endX, endY - 1);
          ctx.lineTo(endX - 3.5, endY - 5.5);
          ctx.lineTo(endX + 3.5, endY - 5.5);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Draw compact static node boxes with title only
      ctx.font = FONT_LABEL;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (const row of rows) {
        for (const node of row) {
          ctx.fillStyle = nodeFill;
          ctx.fillRect(node.x, node.y, node.w, node.h);

          ctx.strokeStyle = `rgba(${fg}, 0.2)`;
          ctx.lineWidth = 1;
          ctx.strokeRect(
            node.x + 0.5,
            node.y + 0.5,
            node.w - 1,
            node.h - 1,
          );

          const textBlockH = node.lines.length * LINE_H;
          const firstLineCenterY =
            node.y + (node.h - textBlockH) / 2 + LINE_H / 2;

          ctx.fillStyle = `rgba(${fg}, 0.88)`;
          for (let l = 0; l < node.lines.length; l += 1) {
            ctx.fillText(
              node.lines[l],
              node.x + node.w / 2,
              firstLineCenterY + l * LINE_H,
            );
          }
        }
      }

      ctx.restore();
    };

    const resizeAndRender = () => {
      const cssW = Math.floor(containerRef.clientWidth);
      if (cssW < 40) return;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      layout = computeLayout(ctx, props.architecture, cssW);

      const targetW = Math.round(layout.width * dpr);
      const targetH = Math.round(layout.height * dpr);
      if (canvasRef.width !== targetW || canvasRef.height !== targetH) {
        canvasRef.width = targetW;
        canvasRef.height = targetH;
      }
      canvasRef.style.width = `${layout.width}px`;
      canvasRef.style.height = `${layout.height}px`;

      draw();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!layout) return;
      const rect = canvasRef.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      let tip = "";
      for (const row of layout.rows) {
        for (const node of row) {
          if (px >= node.x && px <= node.x + node.w && py >= node.y && py <= node.y + node.h) {
            tip = node.detail;
            break;
          }
        }
        if (tip) break;
      }
      if (canvasRef.title !== tip) {
        canvasRef.title = tip;
      }
    };

    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains("dark");
      if (nextDark !== isDark) {
        isDark = nextDark;
        draw();
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    let resizeRaf = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (!resizeRaf) {
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          resizeAndRender();
        });
      }
    });
    resizeObserver.observe(containerRef);

    canvasRef.addEventListener("pointermove", onPointerMove);

    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) resizeAndRender();
    });

    renderFn = resizeAndRender;
    resizeAndRender();

    return () => {
      cancelled = true;
      renderFn = undefined;
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      themeObserver.disconnect();
      resizeObserver.disconnect();
      canvasRef.removeEventListener("pointermove", onPointerMove);
    };
  });

  createEffect(
    () => [props.architecture.steps, props.active] as const,
    () => {
      renderFn?.();
    },
  );

  return (
    <div
      ref={containerRef}
      class="relative w-full overflow-hidden border border-black/12 bg-black/[0.02] dark:border-white/12 dark:bg-white/[0.02]"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        class="block w-full"
      />
      <ol aria-label={props.architecture.title} class="sr-only">
        <For each={props.architecture.steps}>
          {(step) => (
            <li>
              <strong>{step.label}</strong>
              {step.detail ? `: ${step.detail}` : ""}
            </li>
          )}
        </For>
      </ol>
    </div>
  );
}
