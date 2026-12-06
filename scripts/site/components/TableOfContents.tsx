import type { TocHeading } from "../types.js";

export function TableOfContents(props: { headings: TocHeading[] }) {
  const { headings } = props;
  if (headings.length === 0) {
    return (
      <aside class="hidden xl:block w-72 shrink-0" aria-hidden="true" />
    );
  }

  return (
    <aside class="hidden xl:block sticky top-12 h-[calc(100vh-3rem)] w-72 shrink-0 border-l border-base-300 px-4 py-8 overflow-y-auto">
      <div class="font-mono text-xs font-bold uppercase tracking-wider text-base-content/70 px-3 mb-3">
        On This Page
      </div>
      <ul class="space-y-0.5">
        {headings.map((h) => (
          <li key={h.slug}>
            <a
              href={`#${h.slug}`}
              class={`block py-1.5 rounded-md text-[0.8125rem] leading-snug transition-colors hover:bg-base-200 hover:text-primary ${
                h.level === 3
                  ? "pl-6 pr-2 text-base-content/65 font-normal"
                  : "px-3 text-base-content/85 font-medium"
              }`}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
