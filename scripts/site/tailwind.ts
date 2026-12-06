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

/* Scholarly research-paper prose styling bound to DaisyUI theme variables */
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
  font-family: "Source Serif 4", Georgia, Cambria, "Times New Roman", serif;
  font-size: 1.125rem;
  line-height: 1.82;
  font-optical-sizing: auto;
}

/* Comfortable 68ch paper reading column for prose text; tables & diagrams expand up to 74rem */
.prose > :where(p, ul, ol, blockquote, h1, h2, h3, h4, hr, [role="note"]) {
  max-width: 68ch;
}

.prose :where(p, li, td, th, strong, h1, h2, h3, h4) {
  color: oklch(var(--bc));
}

.prose :where(p) {
  margin-top: 1.2em;
  margin-bottom: 1.2em;
  text-wrap: pretty;
}

.prose :where(ul, ol) {
  padding-left: 1.55em;
  margin-top: 1.05em;
  margin-bottom: 1.25em;
}

.prose :where(li) {
  margin-top: 0.5em;
  margin-bottom: 0.5em;
}

.prose :where(li > p) {
  margin-top: 0.45em;
  margin-bottom: 0.45em;
}

.prose :where(h1, h2, h3, h4) {
  font-family: "Source Serif 4", Georgia, Cambria, "Times New Roman", serif;
  text-wrap: balance;
}

.prose :where(h1) {
  font-size: 2.25rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.18;
  margin-top: 0;
  margin-bottom: 1.4rem;
}

.prose :where(h2) {
  font-size: 1.55rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  line-height: 1.28;
  margin-top: 3rem;
  margin-bottom: 1.05rem;
  padding-bottom: 0.45rem;
  border-bottom: 1px solid oklch(var(--b3));
}

.prose :where(h3) {
  font-size: 1.22rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  line-height: 1.35;
  margin-top: 2.1rem;
  margin-bottom: 0.75rem;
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
  font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  background-color: oklch(var(--b2));
  color: oklch(var(--bc));
  border: 1px solid oklch(var(--b3));
  border-radius: 0.35rem;
  padding: 0.1rem 0.34rem;
  font-size: 0.81em;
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

/* Academic booktabs-inspired tables in crisp sans-serif */
.prose :where(table) {
  font-family: "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif;
  font-size: 0.885rem;
  line-height: 1.55;
  margin: 0;
  width: 100%;
  border-collapse: collapse;
  border-top: 2px solid oklch(var(--bc) / 0.25);
  border-bottom: 2px solid oklch(var(--bc) / 0.25);
}

.prose :where(thead th) {
  background-color: oklch(var(--b2));
  color: oklch(var(--bc));
  padding: 0.75rem 0.95rem;
  font-weight: 600;
  font-size: 0.82rem;
  letter-spacing: 0.015em;
  border-bottom: 1.5px solid oklch(var(--bc) / 0.2);
}

.prose :where(tbody td) {
  color: oklch(var(--bc));
  padding: 0.75rem 0.95rem;
  vertical-align: top;
  border-bottom: 1px solid oklch(var(--b3) / 0.85);
}

.prose :where(tbody td a) {
  overflow-wrap: anywhere;
  word-break: break-word;
}

.prose :where(tbody tr:last-child td) {
  border-bottom: none;
}

.prose :where(tbody tr:nth-child(even)) {
  background-color: oklch(var(--b2) / 0.35);
}

.prose :where(tbody tr:hover) {
  background-color: oklch(var(--p) / 0.05);
}
`;

  const result = await postcss([
    tailwindcss({
      // Ordering invariant: build_site.ts writes all dist/**/*.html pages before
      // calling compileTailwindCss(); scripts/site/**/*.ts is also scanned so
      // utility classes emitted in markdown.ts template strings are included.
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
            serif: [
              '"Source Serif 4"',
              "Georgia",
              "Cambria",
              '"Times New Roman"',
              "serif",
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
              primary: "#1e40af",
              "primary-content": "#ffffff",
              secondary: "#0e7490",
              "secondary-content": "#ffffff",
              "base-100": "#fcfcfa",
              "base-200": "#f5f4ef",
              "base-300": "#e5e2d9",
              "base-content": "#1c1917",
              info: "#0369a1",
              success: "#15803d",
              warning: "#b45309",
              error: "#b91c1c",
            },
            dark: {
              ...daisyThemes["dark"],
              primary: "#60a5fa",
              "primary-content": "#08101d",
              secondary: "#22d3ee",
              "secondary-content": "#082f49",
              "base-100": "#0d1117",
              "base-200": "#131922",
              "base-300": "#242c38",
              "base-content": "#e2e5ea",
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
