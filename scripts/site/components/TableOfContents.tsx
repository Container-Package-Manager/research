import type { TocHeading } from "../types.js";

export function TableOfContents(props: { headings: TocHeading[] }) {
  const { headings } = props;
  if (headings.length === 0) {
    return null;
  }

  return (
    <aside class="hidden xl:block sticky top-16 h-[calc(100vh-4rem)] w-72 shrink-0 border-l border-base-300 px-4 py-8 overflow-y-auto">
      <div class="font-mono text-xs font-bold uppercase tracking-wider text-base-content/70 px-3 mb-3">
        On This Page
      </div>
      <ul class="space-y-0.5 border-l border-base-300">
        {headings.map((h) => (
          <li key={h.slug}>
            <a
              href={`#${h.slug}`}
              class={`block py-1.5 text-[0.8125rem] leading-snug transition-colors hover:text-primary border-l-2 border-transparent hover:border-primary -ml-[1px] ${
                h.level === 3
                  ? "pl-6 text-base-content/65 font-normal"
                  : "pl-3 text-base-content/85 font-medium"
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
