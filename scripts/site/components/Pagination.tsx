import { computeRelativeHref } from "../discovery.js";
import type { PageEntry } from "../types.js";

export function Pagination(props: {
  currentPage: PageEntry;
  prevPage?: PageEntry;
  nextPage?: PageEntry;
}) {
  const { currentPage, prevPage, nextPage } = props;

  return (
    <div class="mt-16 pt-8 border-t border-base-300 grid grid-cols-1 sm:grid-cols-2 gap-4">
      {prevPage ? (
        <a
          href={computeRelativeHref(
            currentPage.outRelHtmlPath,
            prevPage.outRelHtmlPath
          )}
          class="card card-compact rounded-xl bg-base-200/75 hover:bg-base-200 border border-base-300 hover:border-primary/50 transition-all"
        >
          <div class="card-body">
            <div class="text-xs font-mono text-base-content/60">
              ← Previous · {prevPage.frontmatter.id}
            </div>
            <div class="text-base font-semibold text-base-content leading-snug">
              {prevPage.frontmatter.title}
            </div>
          </div>
        </a>
      ) : (
        <div />
      )}

      {nextPage ? (
        <a
          href={computeRelativeHref(
            currentPage.outRelHtmlPath,
            nextPage.outRelHtmlPath
          )}
          class="card card-compact rounded-xl bg-base-200/75 hover:bg-base-200 border border-base-300 hover:border-primary/50 text-right transition-all"
        >
          <div class="card-body items-end">
            <div class="text-xs font-mono text-base-content/60">
              {nextPage.frontmatter.id} · Next →
            </div>
            <div class="text-base font-semibold text-base-content leading-snug">
              {nextPage.frontmatter.title}
            </div>
          </div>
        </a>
      ) : (
        <div />
      )}
    </div>
  );
}
