import { computeRelativeHref } from "../discovery.js";
import type { PageEntry } from "../types.js";

const TOP_NAV_LINKS = [
  { label: "Home", targetHtml: "index.html" },
  { label: "Master Index", targetHtml: "INDEX.html" },
  {
    label: "Research",
    targetHtml: "research/01-declarative-git-package-management.html",
  },
  {
    label: "Architecture",
    targetHtml: "architecture/overview-and-dataflow.html",
  },
  {
    label: "ADRs",
    targetHtml: "adr/001-pure-core-and-swappable-runtime-adapters.html",
  },
  { label: "Citations", targetHtml: "citations/sources.html" },
  { label: "Glossary", targetHtml: "GLOSSARY.html" },
];

export function Header(props: { currentPage: PageEntry; homeHref: string }) {
  const { currentPage, homeHref } = props;

  return (
    <header class="navbar sticky top-0 z-30 h-16 min-h-16 bg-base-100/90 backdrop-blur border-b border-base-300 px-4 lg:px-8">
      <div class="navbar-start gap-2 w-auto flex-1 min-w-0">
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

        {/* Breadcrumb trail */}
        <div class="breadcrumbs text-sm py-0 min-w-0">
          <ul>
            <li>
              <a
                href={homeHref}
                class="font-mono font-bold text-base-content hover:text-primary transition-colors"
              >
                cpm
              </a>
            </li>
            <li class="font-mono text-xs sm:text-sm text-base-content/70 truncate">
              {currentPage.repoRelPath}
            </li>
          </ul>
        </div>
      </div>

      {/* Top quick-jump navigation links */}
      <div class="navbar-center hidden md:flex">
        <ul class="menu menu-horizontal px-1 gap-1 text-sm font-medium">
          {TOP_NAV_LINKS.map((item) => {
            const href = computeRelativeHref(
              currentPage.outRelHtmlPath,
              item.targetHtml
            );
            const isSectionActive =
              currentPage.outRelHtmlPath === item.targetHtml ||
              (item.label === "Research" &&
                currentPage.outRelHtmlPath.startsWith("research/")) ||
              (item.label === "Architecture" &&
                currentPage.outRelHtmlPath.startsWith("architecture/")) ||
              (item.label === "ADRs" &&
                currentPage.outRelHtmlPath.startsWith("adr/")) ||
              (item.label === "Citations" &&
                currentPage.outRelHtmlPath.startsWith("citations/"));

            return (
              <li key={item.label}>
                <a
                  href={href}
                  class={
                    isSectionActive
                      ? "bg-primary/10 text-primary font-semibold border border-primary/25 rounded-lg"
                      : "text-base-content/80 hover:text-primary rounded-lg"
                  }
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>
      </div>

      <div class="navbar-end gap-2 w-auto">
        <a
          href="https://github.com/Container-Package-Manager/research"
          class="btn btn-ghost btn-sm font-mono text-xs sm:text-sm text-base-content/80 hover:text-primary"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub ↗
        </a>
      </div>
    </header>
  );
}
