import { computeRelativeHref } from "../discovery.js";
import type { NavGroup, PageEntry } from "../types.js";

export function Sidebar(props: {
  currentPage: PageEntry;
  navGroups: NavGroup[];
  homeHref: string;
}) {
  const { currentPage, navGroups, homeHref } = props;

  return (
    <div class="drawer-side z-40">
      <label
        htmlFor="cpm-drawer"
        aria-label="close sidebar"
        class="drawer-overlay"
      />
      <aside
        id="cpm-sidebar"
        class="bg-base-200 text-base-content w-80 h-full overflow-y-auto border-r border-base-300"
      >
        <div class="h-12 px-5 border-b border-base-300 flex items-center justify-between sticky top-0 z-10 bg-base-200/95 backdrop-blur">
          <a
            href={homeHref}
            class="font-mono font-bold text-sm text-base-content hover:text-primary transition-colors"
          >
            cpm <span class="text-base-content/60 font-normal">/ research</span>
          </a>
          <label
            htmlFor="cpm-drawer"
            class="btn btn-ghost btn-sm lg:hidden"
            aria-label="Close navigation"
          >
            ✕
          </label>
        </div>

        <nav class="px-3 py-4 space-y-3" aria-label="Knowledge Base Navigation">
          {navGroups.map((group, groupIdx) => (
            <details key={group.title} open data-nav-group={String(groupIdx)}>
              <summary class="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden hover:bg-base-300/60 transition-colors">
                <span class="font-mono text-[0.72rem] font-bold uppercase tracking-wider text-base-content/75">
                  {group.title}
                </span>
                <span class="flex items-center gap-1.5 shrink-0">
                  <span class="badge badge-ghost badge-xs font-mono text-base-content/60">
                    {group.badge}
                  </span>
                  <svg
                    class="sidebar-chevron w-3.5 h-3.5 text-base-content/50 transition-transform duration-150"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </span>
              </summary>
              <ul class="mt-1 space-y-0.5 pl-1">
                {group.items.map((item, idx) => {
                  const isActive =
                    item.outRelHtmlPath === currentPage.outRelHtmlPath;
                  const href = computeRelativeHref(
                    currentPage.outRelHtmlPath,
                    item.outRelHtmlPath
                  );
                  const numPrefix = String(idx + 1).padStart(2, "0") + ".";
                  const cleanTitle = item.frontmatter.title.replace(
                    /^ADR-\d+:\s*/i,
                    ""
                  );
                  return (
                    <li key={item.outRelHtmlPath}>
                      <a
                        href={href}
                        data-active={isActive ? "true" : undefined}
                        class={`flex items-baseline gap-2 px-2.5 py-1.5 text-[0.84rem] leading-snug font-medium border-l-2 rounded-r-lg transition-colors ${
                          isActive
                            ? "bg-primary/15 text-primary border-primary"
                            : "text-base-content/85 border-transparent hover:text-base-content hover:bg-base-300/50"
                        }`}
                      >
                        <span class="font-mono text-[0.72rem] font-semibold text-primary shrink-0">
                          {numPrefix}
                        </span>
                        <span>{cleanTitle}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </details>
          ))}
        </nav>
      </aside>
      <script
        dangerouslySetInnerHTML={{
          __html: `
(function() {
  var sidebar = document.getElementById("cpm-sidebar");
  if (!sidebar) return;
  try {
    var closedGroups = JSON.parse(sessionStorage.getItem("cpm-nav-closed") || "[]");
    if (Array.isArray(closedGroups)) {
      closedGroups.forEach(function(id) {
        var el = sidebar.querySelector('details[data-nav-group="' + id + '"]');
        if (el) el.removeAttribute("open");
      });
    }
    var savedScroll = sessionStorage.getItem("cpm-sidebar-scroll");
    if (savedScroll !== null) {
      sidebar.scrollTop = parseInt(savedScroll, 10) || 0;
    } else {
      var activeLink = sidebar.querySelector('a[data-active="true"]');
      if (activeLink && activeLink.scrollIntoView) {
        activeLink.scrollIntoView({ block: "nearest" });
      }
    }
    sidebar.addEventListener("scroll", function() {
      sessionStorage.setItem("cpm-sidebar-scroll", String(sidebar.scrollTop));
    }, { passive: true });
    sidebar.querySelectorAll("details[data-nav-group]").forEach(function(det) {
      det.addEventListener("toggle", function() {
        var closed = [];
        sidebar.querySelectorAll("details[data-nav-group]").forEach(function(d) {
          if (!d.hasAttribute("open")) closed.push(d.getAttribute("data-nav-group"));
        });
        sessionStorage.setItem("cpm-nav-closed", JSON.stringify(closed));
      });
    });
  } catch (e) {}
})();
`,
        }}
      />
    </div>
  );
}
