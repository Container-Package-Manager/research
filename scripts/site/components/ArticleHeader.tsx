import type { PageEntry } from "../types.js";

const STATUS_BADGE_MAP: Record<string, string> = {
  active: "badge-info badge-outline",
  accepted: "badge-success badge-outline",
  proposed: "badge-warning badge-outline",
  draft: "badge-ghost",
};

const TYPE_LABEL_MAP: Record<string, string> = {
  readme: "Project Overview",
  index: "Master Index",
  glossary: "Glossary",
  changelog: "Changelog",
  "research-chapter": "Research Chapter",
  "architecture-spec": "Architecture Spec",
  adr: "Architecture Decision",
  "citation-index": "Citations",
  guide: "Guide",
  experiment: "Experiment Log",
};

export function ArticleHeader(props: { page: PageEntry }) {
  const { page } = props;
  const fm = page.frontmatter;
  const statusClass =
    STATUS_BADGE_MAP[fm.status.toLowerCase()] ?? "badge-ghost";
  const typeLabel = TYPE_LABEL_MAP[fm.type] ?? fm.type;
  const visibleTags = fm.tags.slice(0, 6);

  return (
    <div class="mb-7 pb-5 border-b border-base-300 space-y-2.5">
      <div class="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-mono text-base-content/75">
        <span class="badge badge-neutral font-mono font-semibold">{fm.id}</span>
        <span class={`badge ${statusClass} badge-sm font-mono font-semibold`}>
          {fm.status}
        </span>
        <span class="text-base-content/35">·</span>
        <span>{typeLabel}</span>
        {page.readingMinutes !== undefined && (
          <>
            <span class="text-base-content/35">·</span>
            <span>~{page.readingMinutes} min read</span>
          </>
        )}
        <span class="text-base-content/35">·</span>
        <span>updated {fm.date}</span>
        <span class="text-base-content/35 hidden sm:inline">·</span>
        <span class="text-base-content/55 text-xs hidden sm:inline">
          {page.repoRelPath}
        </span>
      </div>

      {visibleTags.length > 0 && (
        <div class="flex flex-wrap items-center gap-1.5">
          {visibleTags.map((tag) => (
            <span
              key={tag}
              class="rounded-md bg-base-200 border border-base-300 px-2 py-0.5 text-[0.72rem] font-mono text-base-content/70"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
