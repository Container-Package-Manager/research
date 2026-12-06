import * as path from "node:path";
import katex from "katex";
import { Marked, Renderer } from "marked";
import { computeRelativeHref } from "./discovery.js";
import type { PageEntry, TocHeading } from "./types.js";

const ALERT_STYLES: Record<
  string,
  {
    borderClass: string;
    bgClass: string;
    titleClass: string;
    label: string;
    iconPath: string;
  }
> = {
  NOTE: {
    borderClass: "border-info/30 border-l-info",
    bgClass: "bg-info/10",
    titleClass: "text-info",
    label: "Note",
    iconPath:
      "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  },
  TIP: {
    borderClass: "border-success/30 border-l-success",
    bgClass: "bg-success/10",
    titleClass: "text-success",
    label: "Tip",
    iconPath:
      "M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z",
  },
  IMPORTANT: {
    borderClass: "border-primary/30 border-l-primary",
    bgClass: "bg-primary/10",
    titleClass: "text-primary",
    label: "Important",
    iconPath: "M13 10V3L4 14h7v7l9-11h-7z",
  },
  WARNING: {
    borderClass: "border-warning/30 border-l-warning",
    bgClass: "bg-warning/10",
    titleClass: "text-warning",
    label: "Warning",
    iconPath:
      "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
  },
  CAUTION: {
    borderClass: "border-error/30 border-l-error",
    bgClass: "bg-error/10",
    titleClass: "text-error",
    label: "Caution",
    iconPath:
      "M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  },
};

const ASSUMPTION_BADGE_STYLES: Record<string, string> = {
  Active: "badge-warning badge-outline",
  Verified: "badge-success badge-outline",
  Refuted: "badge-error badge-outline",
};

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function slugifyHeading(text: string): string {
  return decodeHtmlEntities(text)
    .replace(/<[^>]+>/g, "")
    .replace(/[`*_~]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function resolveWikilinksAndCitations(
  markdown: string,
  currentPage: PageEntry,
  lookup: Map<string, PageEntry>
): string {
  const codePlaceholders: string[] = [];
  const mathPlaceholders: string[] = [];

  const hrefToSources = computeRelativeHref(
    currentPage.outRelHtmlPath,
    "citations/sources.html"
  );

  // Protect code spans/blocks AND already-transformed backticked cite/asset tags
  let processed = markdown.replace(/```[\s\S]*?```|`[^`\n]+`/g, (match) => {
    let replacement = match;
    if (/^`\[@[A-Za-z0-9_:-]+\]`$/.test(match)) {
      const key = match.slice(3, -2);
      if (currentPage.repoRelPath === "citations/sources.md") {
        replacement = `<code id="cite-${key}" class="font-mono font-semibold text-primary">[@${key}]</code>`;
      } else {
        replacement = `<a href="${hrefToSources}#cite-${key}" class="not-prose inline rounded bg-primary/10 px-1 py-0.5 text-[0.82em] font-mono text-primary no-underline hover:bg-primary/20 transition-colors">[@${key}]</a>`;
      }
    } else if (
      currentPage.repoRelPath === "citations/sources.md" &&
      /^`[a-z0-9_:-]+\.(pdf|html)`$/i.test(match)
    ) {
      const filename = match.slice(1, -1);
      const subFolder = filename.endsWith(".pdf") ? "pdfs" : "html";
      const targetRel = `citations/${subFolder}/${filename}`;
      const href = computeRelativeHref(currentPage.outRelHtmlPath, targetRel);
      replacement = `<a href="${href}" class="link link-primary font-mono text-xs">${filename}</a>`;
    }
    const idx = codePlaceholders.length;
    codePlaceholders.push(replacement);
    return `@@CODE_PLACEHOLDER_${idx}@@`;
  });

  // Render LaTeX math ($$...$$ and $...$) via KaTeX BEFORE marked strips backslashes (like \_)
  processed = processed.replace(
    /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g,
    (_full, displayExpr?: string, inlineExpr?: string) => {
      const isDisplay = displayExpr !== undefined;
      const expr = (isDisplay ? displayExpr : inlineExpr) ?? "";
      const renderedMath = katex.renderToString(expr.trim(), {
        displayMode: isDisplay,
        throwOnError: true,
      });
      const idx = mathPlaceholders.length;
      mathPlaceholders.push(
        isDisplay
          ? `<div class="my-5 rounded-xl border border-base-300 bg-base-200/50 px-4 py-3 overflow-x-auto">${renderedMath}</div>`
          : renderedMath
      );
      return `@@MATH_PLACEHOLDER_${idx}@@`;
    }
  );

  // Resolve Obsidian [[wikilinks]]
  processed = processed.replace(/\[\[([^\[\]]+)\]\]/g, (_full, rawInner) => {
    const unescaped = String(rawInner).trim().replace(/\\\|/g, "|");
    const [targetAndHeading, customLabel] = unescaped.split("|");
    const [rawTarget, rawHeading] = targetAndHeading.split("#");
    const target = rawTarget.trim();
    const heading = rawHeading?.trim();

    let targetPage: PageEntry | undefined;
    if (target === "") {
      targetPage = currentPage;
    } else {
      const key = target.toLowerCase().replace(/\\/g, "/");
      targetPage = lookup.get(key);
      if (!targetPage) {
        const relKey = path.posix
          .join(path.posix.dirname(currentPage.vaultRelPath), key)
          .replace(/\.md$/, "");
        targetPage = lookup.get(relKey);
      }
    }

    const display =
      customLabel?.trim() ||
      (targetPage ? targetPage.frontmatter.title : target || heading || "Link");

    if (!targetPage) {
      return display;
    }

    let href = computeRelativeHref(
      currentPage.outRelHtmlPath,
      targetPage.outRelHtmlPath
    );
    if (heading) {
      href += `#${slugifyHeading(heading)}`;
    }
    return `[${display}](${href})`;
  });

  // Resolve [@citekey] and [@key1; @key2] citations as inline wrappable pills
  processed = processed.replace(
    /\[(@[A-Za-z0-9_:-]+(?:\s*;\s*@[A-Za-z0-9_:-]+)*)\]/g,
    (_full, inner: string) => {
      const keys = inner
        .split(";")
        .map((s) => s.trim().replace(/^@/, ""))
        .filter(Boolean);
      const links = keys.map(
        (k) =>
          `<a href="${hrefToSources}#cite-${k}" class="rounded bg-primary/10 px-1 py-0.5 text-primary no-underline hover:bg-primary/20 transition-colors">@${k}</a>`
      );
      return `<span class="not-prose font-mono text-[0.82em] text-base-content/70">[${links.join(
        "; "
      )}]</span>`;
    }
  );

  return processed
    .replace(
      /@@MATH_PLACEHOLDER_(\d+)@@/g,
      (_m, idxStr) => mathPlaceholders[Number(idxStr)]
    )
    .replace(
      /@@CODE_PLACEHOLDER_(\d+)@@/g,
      (_m, idxStr) => codePlaceholders[Number(idxStr)]
    );
}

function transformAlertsAndAssumptions(
  markdown: string,
  inlineParser: Marked
): string {
  const lines = markdown.split(/\r?\n/);
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const alertMatch = lines[i].match(
      /^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i
    );
    if (alertMatch) {
      const kind = alertMatch[1].toUpperCase();
      const firstLineRest = alertMatch[2].trim();
      const alertBody: string[] = [];
      if (firstLineRest) alertBody.push(firstLineRest);
      i++;
      while (i < lines.length && /^>\s?(.*)$/.test(lines[i])) {
        const m = lines[i].match(/^>\s?(.*)$/);
        if (m) alertBody.push(m[1]);
        i++;
      }

      const style = ALERT_STYLES[kind] ?? ALERT_STYLES.NOTE;
      const renderedInner = inlineParser.parse(alertBody.join("\n")) as string;
      out.push(
        `<div role="note" class="my-6 rounded-xl border ${style.borderClass} border-l-4 ${style.bgClass} px-5 py-4">`,
        `<div class="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider ${style.titleClass} mb-1.5"><svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="${style.iconPath}"/></svg><span>${style.label}</span></div>`,
        `<div class="text-[0.96rem] leading-relaxed [&>p]:my-1.5 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0 [&>ul]:my-2">${renderedInner}</div>`,
        `</div>`
      );
      continue;
    }

    // Match both "- [ ] **Active:** ..." (chapters) and "- [ ] **Active** ([[...]]): ..." (INDEX.md)
    const assumptionMatch = lines[i].match(
      /^-\s+\[( |x|-)\]\s+\*\*(Active|Verified|Refuted)(:)?\*\*(:)?\s+(.+)$/
    );
    if (assumptionMatch) {
      const state = assumptionMatch[2];
      const rest = assumptionMatch[5].replace(
        /\s*#assumption\b/g,
        ' <span class="font-mono text-xs text-base-content/50">#assumption</span>'
      );
      const cls =
        ASSUMPTION_BADGE_STYLES[state] ?? ASSUMPTION_BADGE_STYLES.Active;
      out.push(
        `- <span class="badge ${cls} badge-sm font-mono font-semibold mr-1.5 align-middle">${state}</span> ${rest}`
      );
      i++;
      continue;
    }

    out.push(lines[i]);
    i++;
  }

  return out.join("\n");
}

export function renderPageMarkdown(
  page: PageEntry,
  lookup: Map<string, PageEntry>
): {
  html: string;
  headings: TocHeading[];
} {
  const headings: TocHeading[] = [];
  const renderer = new Renderer();

  renderer.heading = function ({ tokens, depth }) {
    const renderedInline = this.parser.parseInline(tokens);
    const plainText = decodeHtmlEntities(
      renderedInline.replace(/<[^>]+>/g, "")
    );
    const slug = slugifyHeading(plainText);
    if (depth === 2 || depth === 3) {
      headings.push({ level: depth, text: plainText, slug });
    }
    const Tag = `h${depth}`;
    if (renderedInline.includes("<a ")) {
      return `<${Tag} id="${slug}" class="group scroll-mt-20">${renderedInline} <a href="#${slug}" class="text-base-content/35 hover:text-primary ml-1.5 font-normal no-underline" aria-label="Link to section">#</a></${Tag}>\n`;
    }
    return `<${Tag} id="${slug}" class="group scroll-mt-20"><a href="#${slug}" class="heading-link">${renderedInline} <span class="text-base-content/25 group-hover:text-primary ml-1 font-normal transition-colors">#</span></a></${Tag}>\n`;
  };

  renderer.table = function (token) {
    let headerHtml = "";
    for (let j = 0; j < token.header.length; j++) {
      const cell = token.header[j];
      headerHtml += `<th>${this.parser.parseInline(cell.tokens)}</th>`;
    }
    let bodyHtml = "";
    for (let r = 0; r < token.rows.length; r++) {
      const row = token.rows[r];
      let rowHtml = "";
      for (let c = 0; c < row.length; c++) {
        rowHtml += `<td>${this.parser.parseInline(row[c].tokens)}</td>`;
      }
      bodyHtml += `<tr>${rowHtml}</tr>`;
    }
    return `<div class="my-7 overflow-x-auto rounded-xl border border-base-300 shadow-sm"><table class="table w-full"><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>\n`;
  };

  renderer.code = ({ text, lang }) => {
    const escaped = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    if (lang === "mermaid") {
      return `<div class="my-7 rounded-xl border border-base-300 bg-base-200/70 shadow-sm overflow-hidden not-prose"><div class="px-4 py-2 bg-base-200 border-b border-base-300 text-[0.72rem] font-mono uppercase tracking-wider text-base-content/60">Diagram</div><div class="p-5 overflow-x-auto"><pre class="mermaid text-center text-sm">${escaped}</pre></div></div>\n`;
    }

    const langHeader = lang
      ? `<div class="px-4 py-2 bg-base-300/60 border-b border-base-300 text-xs font-mono text-base-content/70">${lang}</div>`
      : "";
    return `<div class="my-6 rounded-xl border border-base-300 bg-base-200 overflow-hidden shadow-sm not-prose">${langHeader}<pre class="p-4 overflow-x-auto text-[0.875rem] font-mono leading-relaxed text-base-content"><code>${escaped}</code></pre></div>\n`;
  };

  const markedInstance = new Marked({ renderer, gfm: true, breaks: false });
  const helperMarked = new Marked({ gfm: true, breaks: false });

  const withLinks = resolveWikilinksAndCitations(page.rawBody, page, lookup);
  const preprocessed = transformAlertsAndAssumptions(withLinks, helperMarked);
  const html = markedInstance.parse(preprocessed) as string;

  return { html, headings };
}
