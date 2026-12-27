"use client";

import { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Underline } from "@tiptap/extension-underline";
import { Highlight } from "@tiptap/extension-highlight";
import { Link } from "@tiptap/extension-link";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { FontFamily } from "@tiptap/extension-font-family";
import { Superscript } from "@tiptap/extension-superscript";
import { Subscript } from "@tiptap/extension-subscript";
import { LineHeight, LINE_HEIGHTS } from "./tiptapLineHeight";
import { FontSize, FONT_SIZES } from "./tiptapFontSize";
import { Indent } from "./tiptapIndent";
import { sanitizeContentHtml, FONT_FAMILIES, TEXT_COLORS, HIGHLIGHT_COLORS } from "@/lib/blog";

// A Word-like toolbar over Tiptap — every control a blog author would
// recognize from MS Word by name (font, size, color, highlight color,
// bold/italic/underline/strike, super/subscript, headings, lists, quote,
// horizontal rule, link, alignment, line spacing, indent, clear
// formatting) plus a Preview tab so it's obvious exactly where each word
// will land on the published post, not just which buttons are toggled on.
// Deliberately no inline images (the cover image + gallery fields already
// cover that) and no code block button (bundled into StarterKit but not
// something a blog post needs a toolbar shortcut for).
function ToolbarButton({ active, disabled, onClick, label, children }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the editor's selection/focus instead of stealing it
      onClick={onClick}
      className={`rounded px-2 py-1 text-sm ${
        active ? "bg-[var(--hms-btn-bg)] text-[var(--hms-btn-fg)]" : "text-slate-600 hover:bg-slate-100"
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

// Left/center/right/justify drawn as little bars rather than text labels —
// the same glyph language Word/Docs use, so it reads at a glance instead
// of needing "Left"/"Center"/... spelled out in a compact toolbar.
const ALIGN_BAR_WIDTHS = {
  left: ["w-4", "w-3", "w-3.5"],
  center: ["w-4", "w-2.5", "w-3"],
  right: ["w-4", "w-3", "w-3.5"],
  justify: ["w-4", "w-4", "w-4"],
};
const ALIGN_ITEMS = { left: "items-start", center: "items-center", right: "items-end", justify: "items-stretch" };
function AlignIcon({ align }) {
  return (
    <span className={`flex flex-col gap-0.5 ${ALIGN_ITEMS[align]}`}>
      {ALIGN_BAR_WIDTHS[align].map((w, i) => (
        <span key={i} className={`h-0.5 ${w} bg-current`} />
      ))}
    </span>
  );
}

// Shared popover for both text color and highlight color — a row of fixed,
// known-safe swatches (matching src/lib/blog.js's sanitizer-trusted lists)
// plus a native color input for anything else, which always emits a safe
// #rrggbb the sanitizer's hex check accepts regardless.
function ColorPicker({ label, icon, swatchColor, colors, onPick, onClear }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block">
      <ToolbarButton label={label} active={open} onClick={() => setOpen((o) => !o)}>
        <span className="flex flex-col items-center leading-none">
          <span>{icon}</span>
          <span
            className="mt-0.5 h-1 w-4 rounded-sm"
            style={{ background: swatchColor || "transparent", border: swatchColor ? "none" : "1px solid #cbd5e1" }}
          />
        </span>
      </ToolbarButton>
      {open && (
        <span className="absolute left-0 top-full z-20 mt-1 flex w-40 flex-wrap gap-1 rounded-md border border-slate-300 bg-white p-2 shadow-md">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(c);
                setOpen(false);
              }}
              className="h-5 w-5 rounded border border-slate-300"
              style={{ background: c }}
            />
          ))}
          <label
            title="Custom color"
            className="flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-dashed border-slate-400 text-[10px] text-slate-500"
          >
            +
            <input
              type="color"
              className="h-0 w-0 opacity-0"
              onChange={(e) => {
                onPick(e.target.value);
                setOpen(false);
              }}
            />
          </label>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onClear();
              setOpen(false);
            }}
            className="w-full rounded px-1 py-0.5 text-left text-[11px] text-slate-500 hover:bg-slate-100"
          >
            Remove
          </button>
        </span>
      )}
    </span>
  );
}

// Replaces a plain browser prompt() with a small inline popover — same
// interaction shape as Word/Docs' own link editor (an input plus Apply/
// Remove), not a jarring native dialog.
function LinkPicker({ editor }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");

  function openPicker() {
    setUrl(editor.getAttributes("link").href || "https://");
    setOpen(true);
  }

  function apply() {
    const trimmed = url.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
    }
    setOpen(false);
  }

  function remove() {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setOpen(false);
  }

  return (
    <span className="relative inline-block">
      <ToolbarButton label="Link" active={editor.isActive("link") || open} onClick={() => (open ? setOpen(false) : openPicker())}>
        Link
      </ToolbarButton>
      {open && (
        <span className="absolute left-0 top-full z-20 mt-1 flex w-64 flex-col gap-2 rounded-md border border-slate-300 bg-white p-2 shadow-md">
          <input
            autoFocus
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apply();
              }
              if (e.key === "Escape") setOpen(false);
            }}
            placeholder="https://example.com"
            className="rounded border border-slate-300 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[var(--hms-accent)]"
          />
          <span className="flex justify-end gap-1">
            {editor.isActive("link") && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={remove}
                className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
              >
                Remove
              </button>
            )}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={apply}
              className="rounded bg-[var(--hms-btn-bg)] px-2 py-1 text-xs text-[var(--hms-btn-fg)]"
            >
              Apply
            </button>
          </span>
        </span>
      )}
    </span>
  );
}

export default function RichTextEditor({ value, onChange }) {
  const [mode, setMode] = useState("write");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] } }),
      Underline,
      Highlight.configure({ multicolor: true }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      }),
      TextAlign.configure({ types: ["paragraph", "heading"] }),
      LineHeight,
      Indent,
      TextStyle,
      Color,
      FontFamily,
      FontSize,
      Superscript,
      Subscript,
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class:
          "min-h-[220px] rounded-b-md border border-t-0 border-slate-300 px-3 py-2 text-sm leading-relaxed focus:outline-none [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_h4]:text-sm [&_h4]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-slate-600 [&_a]:text-blue-600 [&_a]:underline [&_mark]:rounded [&_mark]:bg-yellow-200 [&_mark]:px-0.5 [&_hr]:my-3 [&_hr]:border-slate-300",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  // Resync when the parent resets `value` from outside this component (New
  // Post, switching which post is being edited, Cancel) — never on every
  // keystroke, since our own onUpdate already keeps the parent's value in
  // sync with whatever the editor holds, so the two only disagree right
  // after a genuine external reset.
  useEffect(() => {
    if (!editor) return;
    const incoming = value || "";
    if (incoming !== editor.getHTML()) editor.commands.setContent(incoming, { emitUpdate: false });
  }, [value, editor]);

  if (!editor) return null;

  const currentLineHeight = editor.getAttributes("paragraph").lineHeight || editor.getAttributes("heading").lineHeight || "";
  const currentFontFamily = editor.getAttributes("textStyle").fontFamily || "";
  const currentFontSize = editor.getAttributes("textStyle").fontSize || "";
  const currentTextColor = editor.getAttributes("textStyle").color || "";
  const currentHighlight = editor.getAttributes("highlight").color || (editor.isActive("highlight") ? "#fde047" : "");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-1 rounded-t-md border border-slate-300 bg-slate-50 p-1">
        {mode === "write" ? (
          <div className="flex flex-wrap items-center gap-0.5">
            <select
              title="Font family"
              aria-label="Font family"
              value={currentFontFamily}
              onChange={(e) => {
                const v = e.target.value;
                if (v) editor.chain().focus().setFontFamily(v).run();
                else editor.chain().focus().unsetFontFamily().run();
              }}
              className="max-w-[7rem] rounded border border-transparent bg-transparent px-1 py-1 text-xs text-slate-600 hover:bg-slate-100"
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f.label} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            <select
              title="Font size"
              aria-label="Font size"
              value={currentFontSize}
              onChange={(e) => {
                const v = e.target.value;
                if (v) editor.chain().focus().setFontSize(v).run();
                else editor.chain().focus().unsetFontSize().run();
              }}
              className="rounded border border-transparent bg-transparent px-1 py-1 text-xs text-slate-600 hover:bg-slate-100"
            >
              <option value="">Size</option>
              {FONT_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s.replace("px", "")}
                </option>
              ))}
            </select>
            <span className="mx-1 h-5 w-px bg-slate-300" />
            <ToolbarButton label="Bold (Ctrl+B)" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
              <strong>B</strong>
            </ToolbarButton>
            <ToolbarButton label="Italic (Ctrl+I)" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
              <em>I</em>
            </ToolbarButton>
            <ToolbarButton label="Underline (Ctrl+U)" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}>
              <span className="underline">U</span>
            </ToolbarButton>
            <ToolbarButton label="Strikethrough" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
              <span className="line-through">S</span>
            </ToolbarButton>
            <ToolbarButton label="Highlight" active={editor.isActive("highlight")} onClick={() => editor.chain().focus().toggleHighlight().run()}>
              <span className="rounded bg-yellow-200 px-1">H</span>
            </ToolbarButton>
            <ColorPicker
              label="Highlight color"
              icon={<span className="rounded bg-yellow-200 px-1 text-xs">H</span>}
              swatchColor={currentHighlight}
              colors={HIGHLIGHT_COLORS}
              onPick={(hex) => editor.chain().focus().setHighlight({ color: hex }).run()}
              onClear={() => editor.chain().focus().unsetHighlight().run()}
            />
            <ColorPicker
              label="Text color"
              icon={<strong className="text-xs">A</strong>}
              swatchColor={currentTextColor}
              colors={TEXT_COLORS}
              onPick={(hex) => editor.chain().focus().setColor(hex).run()}
              onClear={() => editor.chain().focus().unsetColor().run()}
            />
            <span className="mx-1 h-5 w-px bg-slate-300" />
            <ToolbarButton label="Superscript (Ctrl+.)" active={editor.isActive("superscript")} onClick={() => editor.chain().focus().unsetMark("subscript").toggleSuperscript().run()}>
              x<sup>2</sup>
            </ToolbarButton>
            <ToolbarButton label="Subscript (Ctrl+,)" active={editor.isActive("subscript")} onClick={() => editor.chain().focus().unsetMark("superscript").toggleSubscript().run()}>
              x<sub>2</sub>
            </ToolbarButton>
            <span className="mx-1 h-5 w-px bg-slate-300" />
            <ToolbarButton label="Heading 2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
              H2
            </ToolbarButton>
            <ToolbarButton label="Heading 3" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
              H3
            </ToolbarButton>
            <ToolbarButton label="Heading 4" active={editor.isActive("heading", { level: 4 })} onClick={() => editor.chain().focus().toggleHeading({ level: 4 }).run()}>
              H4
            </ToolbarButton>
            <span className="mx-1 h-5 w-px bg-slate-300" />
            <ToolbarButton label="Bullet list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
              • List
            </ToolbarButton>
            <ToolbarButton label="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
              1. List
            </ToolbarButton>
            <ToolbarButton label="Quote" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
              “ ”
            </ToolbarButton>
            <ToolbarButton label="Horizontal rule" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
              ―
            </ToolbarButton>
            <LinkPicker editor={editor} />
            <span className="mx-1 h-5 w-px bg-slate-300" />
            <ToolbarButton label="Align left (Ctrl+Shift+L)" active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()}>
              <AlignIcon align="left" />
            </ToolbarButton>
            <ToolbarButton label="Align center (Ctrl+Shift+E)" active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()}>
              <AlignIcon align="center" />
            </ToolbarButton>
            <ToolbarButton label="Align right (Ctrl+Shift+R)" active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()}>
              <AlignIcon align="right" />
            </ToolbarButton>
            <ToolbarButton label="Justify (Ctrl+Shift+J)" active={editor.isActive({ textAlign: "justify" })} onClick={() => editor.chain().focus().setTextAlign("justify").run()}>
              <AlignIcon align="justify" />
            </ToolbarButton>
            <span className="mx-1 h-5 w-px bg-slate-300" />
            <select
              title="Line spacing"
              aria-label="Line spacing"
              value={currentLineHeight}
              onChange={(e) => {
                const v = e.target.value;
                if (v) editor.chain().focus().setLineHeight(v).run();
                else editor.chain().focus().unsetLineHeight().run();
              }}
              className="rounded border border-transparent bg-transparent px-1 py-1 text-xs text-slate-600 hover:bg-slate-100"
            >
              <option value="">Spacing</option>
              {LINE_HEIGHTS.map((lh) => (
                <option key={lh} value={lh}>
                  {lh === "1" ? "Single" : lh === "2" ? "Double" : lh}
                </option>
              ))}
            </select>
            <ToolbarButton label="Decrease indent" onClick={() => editor.chain().focus().decreaseIndent().run()}>
              ⇤
            </ToolbarButton>
            <ToolbarButton label="Increase indent" onClick={() => editor.chain().focus().increaseIndent().run()}>
              ⇥
            </ToolbarButton>
            <span className="mx-1 h-5 w-px bg-slate-300" />
            <ToolbarButton label="Clear formatting" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}>
              T<span className="line-through">x</span>
            </ToolbarButton>
            <ToolbarButton label="Undo (Ctrl+Z)" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
              ↶
            </ToolbarButton>
            <ToolbarButton label="Redo (Ctrl+Shift+Z)" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
              ↷
            </ToolbarButton>
          </div>
        ) : (
          <p className="px-1 text-xs text-slate-500">Preview — exactly how this will look on the published post.</p>
        )}

        <div className="flex gap-1">
          <ToolbarButton label="Write" active={mode === "write"} onClick={() => setMode("write")}>
            Write
          </ToolbarButton>
          <ToolbarButton label="Preview" active={mode === "preview"} onClick={() => setMode("preview")}>
            Preview
          </ToolbarButton>
        </div>
      </div>

      {mode === "write" ? (
        <EditorContent editor={editor} />
      ) : (
        <div
          className="rte-preview min-h-[220px] rounded-b-md border border-t-0 border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed"
          dangerouslySetInnerHTML={{ __html: sanitizeContentHtml(value) }}
        />
      )}
    </div>
  );
}
