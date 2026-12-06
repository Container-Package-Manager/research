import type { NavGroup, PageEntry } from "../types.js";
import { ArticleHeader } from "./ArticleHeader.js";
import { Header } from "./Header.js";
import { Pagination } from "./Pagination.js";
import { Sidebar } from "./Sidebar.js";
import { TableOfContents } from "./TableOfContents.js";

export function PageLayout(props: {
  page: PageEntry;
  navGroups: NavGroup[];
  prevPage?: PageEntry;
  nextPage?: PageEntry;
  cssHref: string;
  homeHref: string;
}) {
  const { page, navGroups, prevPage, nextPage, cssHref, homeHref } = props;
  const fm = page.frontmatter;

  return (
    <html lang="en" class="scroll-smooth">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{`${fm.title} — cpm Research`}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&display=swap"
        />
        <link rel="stylesheet" href={cssHref} />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css"
        />
      </head>
      <body class="bg-base-100 text-base-content antialiased min-h-screen font-sans">
        <div class="drawer lg:drawer-open">
          <input id="cpm-drawer" type="checkbox" class="drawer-toggle" />

          <div class="drawer-content flex flex-col min-h-screen w-full">
            <Header currentPage={page} homeHref={homeHref} />

            <div class="flex-1 flex w-full">
              <main class="flex-1 min-w-0 w-full px-6 sm:px-10 lg:px-16 py-10 lg:py-14">
                <div class="max-w-[74rem] mx-auto w-full">
                  <ArticleHeader page={page} />

                  <article
                    class="prose max-w-none"
                    dangerouslySetInnerHTML={{ __html: page.htmlBody ?? "" }}
                  />

                  <Pagination
                    currentPage={page}
                    prevPage={prevPage}
                    nextPage={nextPage}
                  />
                </div>
              </main>

              <TableOfContents headings={page.headings} />
            </div>
          </div>

          <Sidebar
            currentPage={page}
            navGroups={navGroups}
            homeHref={homeHref}
          />
        </div>

        {page.htmlBody?.includes('class="mermaid') && (
          <script
            type="module"
            dangerouslySetInnerHTML={{
              __html: `
import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
mermaid.initialize({ startOnLoad: true, theme: isDark ? 'dark' : 'default' });
`,
            }}
          />
        )}
      </body>
    </html>
  );
}
