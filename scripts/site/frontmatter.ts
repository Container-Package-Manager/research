import type { Frontmatter } from "./types.js";

export interface RawFrontmatter {
  id?: string;
  title?: string;
  type?: string;
  status?: string;
  date?: string;
  tags?: string[] | string;
  aliases?: string[] | string;
  [key: string]: unknown;
}

const DEFAULT_FRONTMATTER: Frontmatter = {
  id: "DOC",
  title: "Document",
  type: "doc",
  status: "active",
  date: "2026-12-06",
  tags: [],
  aliases: [],
};

/**
 * Parses and validates the YAML frontmatter block using the strict subset
 * required by this knowledge base (flat scalars, bracket lists, and `- item` lists).
 */
export function parseYamlFrontmatter(raw: string): {
  frontmatter: RawFrontmatter | null;
  body: string;
  errors: string[];
} {
  const errors: string[] = [];
  if (!raw.startsWith("---\n") && !raw.startsWith("---\r\n")) {
    return {
      frontmatter: null,
      body: raw,
      errors: ["Missing opening YAML frontmatter delimiter '---' on line 1"],
    };
  }

  const endMatch = raw.match(/\r?\n---\r?\n/);
  if (!endMatch || endMatch.index === undefined) {
    return {
      frontmatter: null,
      body: raw,
      errors: ["Missing closing YAML frontmatter delimiter '---'"],
    };
  }

  const yamlText = raw.slice(4, endMatch.index);
  const body = raw.slice(endMatch.index + endMatch[0].length);
  const fm: RawFrontmatter = {};
  const lines = yamlText.split(/\r?\n/);

  let currentListKey: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith("#")) {
      continue;
    }

    const listItemMatch = line.match(/^\s+-\s+(.*)$/);
    if (listItemMatch && currentListKey) {
      const val = listItemMatch[1].trim().replace(/^["']|["']$/g, "");
      const existing = fm[currentListKey];
      if (Array.isArray(existing)) {
        existing.push(val);
      } else {
        fm[currentListKey] = [val];
      }
      continue;
    }

    const kvMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kvMatch) {
      errors.push(`Invalid YAML frontmatter syntax at line ${i + 2}: '${line}'`);
      continue;
    }

    const key = kvMatch[1];
    const rawVal = kvMatch[2].trim();

    if (rawVal === "") {
      fm[key] = [];
      currentListKey = key;
    } else if (rawVal.startsWith("[") && rawVal.endsWith("]")) {
      currentListKey = null;
      const inner = rawVal.slice(1, -1).trim();
      fm[key] = inner
        ? inner.split(",").map((s) => s.trim().replace(/^["']|["']$/g, ""))
        : [];
    } else {
      currentListKey = null;
      fm[key] = rawVal.replace(/^["']|["']$/g, "");
    }
  }

  return { frontmatter: fm, body, errors };
}

export function parseFrontmatter(raw: string): {
  frontmatter: Frontmatter;
  body: string;
} {
  const { frontmatter: fm, body } = parseYamlFrontmatter(raw);
  if (!fm) {
    return {
      frontmatter: { ...DEFAULT_FRONTMATTER, tags: [], aliases: [] },
      body,
    };
  }

  return {
    frontmatter: {
      id: typeof fm.id === "string" ? fm.id : DEFAULT_FRONTMATTER.id,
      title:
        typeof fm.title === "string" ? fm.title : DEFAULT_FRONTMATTER.title,
      type: typeof fm.type === "string" ? fm.type : DEFAULT_FRONTMATTER.type,
      status:
        typeof fm.status === "string" ? fm.status : DEFAULT_FRONTMATTER.status,
      date: typeof fm.date === "string" ? fm.date : DEFAULT_FRONTMATTER.date,
      tags: Array.isArray(fm.tags) ? (fm.tags as string[]) : [],
      aliases: Array.isArray(fm.aliases) ? (fm.aliases as string[]) : [],
    },
    body,
  };
}

export function extractFrontmatterField(
  raw: string,
  key: "id" | "title" | "status" | "date" | "type"
): string {
  const val = parseYamlFrontmatter(raw).frontmatter?.[key];
  return typeof val === "string" ? val : "";
}
