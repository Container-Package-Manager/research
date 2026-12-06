import type { PageEntry } from "../types.js";

export function Header(props: { currentPage: PageEntry; homeHref: string }) {
  const { currentPage, homeHref } = props;
  const fm = currentPage.frontmatter;

  return (
    <header class="navbar sticky top-0 z-30 h-12 min-h-12 bg-base-100/90 backdrop-blur border-b border-base-300 px-4 lg:px-8 flex items-center justify-between">
      <div class="flex items-center gap-2 min-w-0">
        <label
          htmlFor="cpm-drawer"
          class="btn btn-square btn-ghost btn-sm drawer-button lg:hidden shrink-0"
          title="Open Navigation Drawer"
        >
          <svg
            class="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 6h16M4 12h16M4 18h16"
            />
          </svg>
        </label>

        <a
          href={homeHref}
          class="font-mono font-bold text-sm text-base-content hover:text-primary transition-colors lg:hidden"
        >
          cpm <span class="text-base-content/55 font-normal">/ research</span>
        </a>

        <div class="hidden lg:flex items-center gap-2 font-mono text-xs text-base-content/65">
          <span class="font-semibold text-base-content/85">cpm</span>
          <span>/</span>
          <span class="text-primary font-semibold">{fm.id}</span>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <a
          href="https://github.com/Container-Package-Manager/research"
          class="btn btn-ghost btn-xs sm:btn-sm font-mono text-xs text-base-content/75 hover:text-primary"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub ↗
        </a>
      </div>
    </header>
  );
}
