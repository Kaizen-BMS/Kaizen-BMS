"use strict";

// Shared helpers for the blog CMS — used by the public (company) blog pages
// and the admin API routes alike, so slug rules, paragraph rendering and
// author display never drift apart between the two.

const DOMPurify = require("isomorphic-dompurify");

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function slugify(title) {
  return String(title)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 191);
}

/** Splits stored content (blank-line-separated) into paragraphs for <p> rendering. */
function paragraphsOf(content) {
  return String(content || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

// blog_posts.content moved from plain blank-line-separated text to real
// HTML (the new Word-like rich text editor's output — bold, highlight,
// headings, lists). Posts written before this change stay stored as plain
// text; `isRichHtml` tells the two apart so the public page can keep
// rendering old posts exactly as before (via paragraphsOf) while new/
// re-edited posts render as real HTML — no migration script touches
// existing post content.
const RICH_HTML_RE = /<(p|ul|ol|h[1-6]|blockquote)[ >]/i;
function isRichHtml(content) {
  return RICH_HTML_RE.test(String(content || ""));
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Wraps legacy blank-line-separated plain text into real <p> HTML — used to pre-fill the rich text editor when opening an old post for edit. */
function plainTextToHtml(text) {
  return paragraphsOf(text)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");
}

// The one allowlist both the admin save routes and the public render path
// sanitize against — belt-and-suspenders on both ends, same "never trust
// bare" discipline as checkContractAccess()/resolvePatientIdFilter()
// elsewhere in this codebase, even though CONTENT_EDITOR/SUPER_ADMIN are
// trusted roles. Deliberately no <img> — inline images in the body aren't
// part of this editor (cover image + gallery already cover that), so a
// stray one is stripped rather than rendered.
const ALLOWED_TAGS = ["p", "br", "strong", "b", "em", "i", "u", "s", "strike", "mark", "span", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "a", "hr", "sup", "sub"];
const ALLOWED_ATTR = ["href", "target", "rel", "class", "style", "data-color"];

// Font family is the one style value that's a free-form string rather than
// a small fixed vocabulary (unlike "left"/"center"/... for alignment) — so
// instead of a regex, the sanitizer hook below only ever lets through one
// of these exact, known-safe stacks. Exported so the editor's own font
// dropdown offers precisely the set the hook will actually preserve —
// one list, not two that could drift (same reasoning as bookAppointment()/
// resolveTokenNumber() elsewhere in this codebase).
const FONT_FAMILIES = [
  { label: "Default", value: "" },
  { label: "Serif", value: "Georgia, 'Times New Roman', serif" },
  { label: "Sans-serif", value: "Arial, Helvetica, sans-serif" },
  { label: "Monospace", value: "'Courier New', Courier, monospace" },
  { label: "Times New Roman", value: "'Times New Roman', Times, serif" },
  { label: "Verdana", value: "Verdana, Geneva, sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', Helvetica, sans-serif" },
];
const FONT_FAMILY_LOOKUP = new Map(FONT_FAMILIES.filter((f) => f.value).map((f) => [f.value.toLowerCase(), f.value]));

// Curated swatches (not a freeform color picker's worth of hex values) for
// text color and highlight color — small, known palettes, same "fixed list
// the sanitizer can trust" shape as FONT_FAMILIES above. The hook itself
// still accepts any valid hex, not just these, since a custom <input
// type="color"> swatch is also offered and always emits a safe #rrggbb.
const TEXT_COLORS = ["#111827", "#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#2563eb", "#7c3aed", "#db2777"];
const HIGHLIGHT_COLORS = ["#fef08a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#fed7aa", "#e9d5ff"];

// The rich text editor's alignment, line spacing, indent, font family/size
// and text/highlight color controls all render as a plain inline `style`
// attribute — the one place this sanitizer can't just allow-or-strip a
// whole attribute, since an unrestricted `style` is a real CSS-injection
// surface (e.g. `position: fixed` overlay tricks, `expression(...)`). This
// hook runs once (module load, not per-call — DOMPurify hooks are global on
// the shared instance) and rebuilds `style` declaration-by-declaration,
// keeping only values that match each property's own known-safe shape and
// dropping everything else, including unrecognized properties entirely.
let hookInstalled = false;
function installStyleHook() {
  if (hookInstalled) return;
  hookInstalled = true;
  DOMPurify.addHook("uponSanitizeAttribute", (node, data) => {
    if (data.attrName !== "style") return;
    const safe = [];
    for (const decl of String(data.attrValue || "").split(";")) {
      const sepIdx = decl.indexOf(":");
      if (sepIdx === -1) continue;
      const prop = decl.slice(0, sepIdx).trim().toLowerCase();
      const val = decl.slice(sepIdx + 1).trim().toLowerCase();
      if (!prop || !val) continue;
      if (prop === "text-align" && /^(left|right|center|justify)$/.test(val)) {
        safe.push(`text-align: ${val}`);
      } else if (prop === "line-height" && /^[0-9](\.[0-9]+)?$/.test(val)) {
        safe.push(`line-height: ${val}`);
      } else if (prop === "margin-left") {
        const m = /^([0-9]{1,3})px$/.exec(val);
        if (m && Number(m[1]) <= 200) safe.push(`margin-left: ${m[1]}px`);
      } else if (prop === "font-size") {
        const m = /^([0-9]{1,3})px$/.exec(val);
        if (m && Number(m[1]) >= 8 && Number(m[1]) <= 96) safe.push(`font-size: ${m[1]}px`);
      } else if (prop === "font-family") {
        const canonical = FONT_FAMILY_LOOKUP.get(val);
        if (canonical) safe.push(`font-family: ${canonical}`);
      } else if (prop === "color") {
        if (val === "inherit") safe.push("color: inherit");
        else if (/^#[0-9a-f]{3,8}$/.test(val)) safe.push(`color: ${val}`);
      } else if (prop === "background-color" && /^#[0-9a-f]{3,8}$/.test(val)) {
        safe.push(`background-color: ${val}`);
      }
    }
    data.attrValue = safe.join("; ");
  });
}
installStyleHook();

function sanitizeContentHtml(html) {
  return DOMPurify.sanitize(String(html || ""), { ALLOWED_TAGS, ALLOWED_ATTR });
}

/** Plain-text word count, HTML tags stripped — used for reading-time estimates regardless of whether content is rich HTML or legacy plain text. */
function stripHtmlTags(html) {
  return String(html || "").replace(/<[^>]*>/g, " ");
}

/** Is the rich text editor's value effectively empty (no real text, e.g. "<p></p>")? */
function isContentEmpty(html) {
  return stripHtmlTags(html).replace(/&nbsp;/gi, " ").trim().length === 0;
}

/**
 * Turns a plain textarea value (one Key Takeaway per line) into the array
 * stored in blog_posts.key_points — used by the admin form before
 * submitting.
 */
function parseLines(raw) {
  return String(raw || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

// blog_posts.key_points / .gallery_images came back from `prisma db pull`
// as plain `String? @db.LongText`, not Prisma's `Json` type — MariaDB's
// JSON type is LONGTEXT under a CHECK constraint, same as
// module_connections.allowed_fields (see moduleConnections.js's own
// parseJsonArray/JSON.stringify pair) — so these need the same manual
// stringify-on-write / parse-on-read, never a bare array passed straight
// to Prisma.
function parseJsonArray(v) {
  if (!v) return [];
  try {
    const parsed = typeof v === "string" ? JSON.parse(v) : v;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function toJsonArrayOrNull(arr) {
  return Array.isArray(arr) && arr.length ? JSON.stringify(arr) : null;
}

// What the public page shows under "Written by" — real name + a plain-
// English label for which kind of account wrote it, per the owner's own
// request ("hume pata lage ki admin ne ya uss user ne likha"). No author
// row (the 3 posts seeded before per-author attribution existed) falls
// back to the same "Kaizen BMS Team" byline every post already showed.
const AUTHOR_ROLE_LABEL = {
  SUPER_ADMIN: "Kaizen BMS Admin",
  CONTENT_EDITOR: "Content Editor",
};

function authorDisplay(author) {
  if (!author) return { name: "Kaizen BMS Team", roleLabel: null };
  return {
    name: author.name,
    roleLabel: AUTHOR_ROLE_LABEL[author.role] || null,
  };
}

module.exports = {
  SLUG_RE,
  slugify,
  paragraphsOf,
  parseLines,
  parseJsonArray,
  toJsonArrayOrNull,
  authorDisplay,
  isRichHtml,
  plainTextToHtml,
  sanitizeContentHtml,
  stripHtmlTags,
  isContentEmpty,
  FONT_FAMILIES,
  TEXT_COLORS,
  HIGHLIGHT_COLORS,
};
