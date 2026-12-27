"use client";

import { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Underline } from "@tiptap/extension-underline";
import { Highlight } from "@tiptap/extension-highlight";
import { Link } from "@tiptap/extension-link";
import { TextAlign } from "@tiptap/extension-text-align";
import { LineHeight, LINE_HEIGHTS } from "./tiptapLineHeight";
import { sanitizeContentHtml } from "@/lib/blog";

// A small Word-like toolbar over Tiptap — Bold/Italic/Underline/Strike/
// Highlight/Headings/Lists/Quote/Link/Alignment/Line spacing, the actual
// formatting a blog author asks for by name, plus a Preview tab so it's
// obvious exactly where each word will land on the published post (not
// just which buttons are toggled on). Deliberately no inline images (the
// cover image + gallery fields already cover that) and no code block
// button (bundled into StarterKit but not something a blog post needs a
// toolbar shortcut for).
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

export default function RichTextEditor({ value, onChange }) {
  const [mode, setMode] = useState("write");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] } }),
      Underline,
      Highlight,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      }),
      TextAlign.configure({ types: ["paragraph", "heading"] }),
      LineHeight,
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class:
          "min-h-[220px] rounded-b-md border border-t-0 border-slate-300 px-3 py-2 text-sm leading-relaxed focus:outline-none [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-slate-600 [&_a]:text-blue-600 [&_a]:underline [&_mark]:rounded [&_mark]:bg-yellow-200 [&_mark]:px-0.5",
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

  function setLink() {
    const previous = editor.getAttributes("link").href;
    const url = prompt("Link URL", previous || "https://");
    if (url === null) return;
    if (!url.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  }

  const currentLineHeight = editor.getAttributes("paragraph").lineHeight || editor.getAttributes("heading").lineHeight || "";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-1 rounded-t-md border border-slate-300 bg-slate-50 p-1">
        {mode === "write" ? (
          <div className="flex flex-wrap items-center gap-0.5">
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
            <span className="mx-1 h-5 w-px bg-slate-300" />
            <ToolbarButton label="Heading 2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
              H2
            </ToolbarButton>
            <ToolbarButton label="Heading 3" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
              H3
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
            <ToolbarButton label="Link" active={editor.isActive("link")} onClick={setLink}>
              Link
            </ToolbarButton>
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
            <span className="mx-1 h-5 w-px bg-slate-300" />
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
