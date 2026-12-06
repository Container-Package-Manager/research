import * as path from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import typography from "@tailwindcss/typography";
import daisyui from "daisyui";
import daisyThemes from "daisyui/src/theming/themes.js";

export async function compileTailwindCss(
  repoRoot: string,
  distRoot: string
): Promise<string> {
  const inputCss = `
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  html {
    font-feature-settings: "cv02", "cv03", "cv04", "cv11";
  }

  ::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }
  ::-webkit-scrollbar-track {
    background: transparent;
  }
  ::-webkit-scrollbar-thumb {
    background: oklch(var(--b3));
    border-radius: 9999px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: oklch(var(--bc) / 0.35);
  }
}

/* Rotate sidebar chevron smoothly when <details> is open */
details[open] > summary .sidebar-chevron {
  transform: rotate(180deg);
}

/* Bind @tailwindcss/typography (.prose) directly to DaisyUI's high-contrast theme variables */
.prose {
  --tw-prose-body: oklch(var(--bc));
  --tw-prose-headings: oklch(var(--bc));
  --tw-prose-lead: oklch(var(--bc));
  --tw-prose-links: oklch(var(--p));
  --tw-prose-bold: oklch(var(--bc));
  --tw-prose-counters: oklch(var(--bc) / 0.65);
  --tw-prose-bullets: oklch(var(--p) / 0.65);
  --tw-prose-hr: oklch(var(--b3));
  --tw-prose-quotes: oklch(var(--bc));
  --tw-prose-quote-borders: oklch(var(--p));
  --tw-prose-captions: oklch(var(--bc) / 0.65);
  --tw-prose-code: oklch(var(--bc));
  --tw-prose-pre-code: oklch(var(--bc));
  --tw-prose-pre-bg: oklch(var(--b2));
  --tw-prose-th-borders: oklch(var(--b3));
  --tw-prose-td-borders: oklch(var(--b3));
  color: oklch(var(--bc));
  font-size: 1.03rem;
  line-height: 1.78;
}

/* Smart Measure: comfortable 74ch reading column for prose text, while tables & diagrams use full container width */
.prose > :where(p, ul, ol, blockquote, h1, h2, h3, h4, hr, [role="note"]) {
  max-width: 74ch;
}

.prose :where(p, li, td, th, strong, h1, h2, h3, h4) {
  color: oklch(var(--bc));
}

.prose :where(p) {
  margin-top: 1.1em;
  margin-bottom: 1.1em;
}

.prose :where(li) {
  margin-top: 0.35em;
  margin-bottom: 0.35em;
}

.prose :where(h1) {
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.2;
  margin-top: 0;
  margin-bottom: 1.25rem;
}

.prose :where(h2) {
  font-weight: 700;
  letter-spacing: -0.015em;
  margin-top: 2.5rem;
  margin-bottom: 1rem;
  padding-bottom: 0.45rem;
  border-bottom: 1px solid oklch(var(--b3));
}

.prose :where(h3) {
  font-weight: 600;
  letter-spacing: -0.01em;
  margin-top: 1.9rem;
  margin-bottom: 0.7rem;
}

.prose :where(a):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
  color: oklch(var(--p));
  font-weight: 500;
  text-decoration: underline;
  text-decoration-color: oklch(var(--p) / 0.35);
  text-underline-offset: 4px;
  transition: text-decoration-color 0.15s ease;
}

.prose :where(a):not(:where([class~="not-prose"], [class~="not-prose"] *)):hover {
  text-decoration-color: oklch(var(--p));
}

.prose :where(code):not(:where([class~="not-prose"], [class~="not-prose"] *, pre *)) {
  background-color: oklch(var(--b2));
  color: oklch(var(--bc));
  border: 1px solid oklch(var(--b3));
  border-radius: 0.375rem;
  padding: 0.1rem 0.36rem;
  font-size: 0.85em;
  font-weight: 500;
}

.prose :where(code):not(:where([class~="not-prose"], [class~="not-prose"] *))::before,
.prose :where(code):not(:where([class~="not-prose"], [class~="not-prose"] *))::after {
  content: none;
}

.prose :where(h1, h2, h3, h4) a.heading-link {
  color: oklch(var(--bc));
  text-decoration: none;
  font-weight: inherit;
}

.prose :where(h1, h2, h3, h4) a.heading-link:hover {
  color: oklch(var(--p));
}

.prose :where(table) {
  font-size: 0.91rem;
  line-height: 1.55;
  margin: 0;
  width: 100%;
}

.prose :where(thead th) {
  background-color: oklch(var(--b2));
  color: oklch(var(--bc));
  padding: 0.7rem 0.9rem;
  font-weight: 600;
  font-size: 0.84rem;
  letter-spacing: 0.01em;
  border-bottom: 1px solid oklch(var(--b3));
}

.prose :where(tbody td) {
  color: oklch(var(--bc));
  padding: 0.7rem 0.9rem;
  vertical-align: top;
  border-bottom: 1px solid oklch(var(--b3) / 0.7);
}

.prose :where(tbody td a) {
  overflow-wrap: anywhere;
  word-break: break-word;
}

.prose :where(tbody tr:last-child td) {
  border-bottom: none;
}

.prose :where(tbody tr:nth-child(even)) {
  background-color: oklch(var(--b2) / 0.45);
}

.prose :where(tbody tr:hover) {
  background-color: oklch(var(--p) / 0.05);
}
`;

  const result = await postcss([
    tailwindcss({
      content: [
        path.join(repoRoot, "scripts/site/**/*.ts"),
        path.join(repoRoot, "scripts/site/**/*.tsx"),
        path.join(distRoot, "**/*.html"),
      ],
      theme: {
        extend: {
          fontFamily: {
            sans: [
              "Inter",
              "ui-sans-serif",
              "system-ui",
              "-apple-system",
              "sans-serif",
            ],
            mono: [
              "JetBrains Mono",
              "ui-monospace",
              "SFMono-Regular",
              "Menlo",
              "monospace",
            ],
          },
        },
      },
      plugins: [typography, daisyui],
      daisyui: {
        themes: [
          {
            light: {
              ...daisyThemes["light"],
              primary: "#2563eb",
              "primary-content": "#ffffff",
              secondary: "#0891b2",
              "secondary-content": "#ffffff",
              "base-100": "#ffffff",
              "base-200": "#f8fafc",
              "base-300": "#e2e8f0",
              "base-content": "#0f172a",
              info: "#0284c7",
              success: "#16a34a",
              warning: "#d97706",
              error: "#dc2626",
            },
            dark: {
              ...daisyThemes["dark"],
              primary: "#60a5fa",
              "primary-content": "#08101d",
              secondary: "#22d3ee",
              "secondary-content": "#082f49",
              "base-100": "#0b1120",
              "base-200": "#111827",
              "base-300": "#1e293b",
              "base-content": "#e2e8f0",
              info: "#38bdf8",
              success: "#4ade80",
              warning: "#fbbf24",
              error: "#f87171",
            },
          },
        ],
        darkTheme: "dark",
        logs: false,
      },
    } as Parameters<typeof tailwindcss>[0]),
  ]).process(inputCss, { from: undefined });

  return result.css;
}
