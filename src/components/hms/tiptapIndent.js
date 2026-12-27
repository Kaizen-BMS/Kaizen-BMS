"use client";

import { Extension } from "@tiptap/core";

// No official Tiptap indent extension exists — same fix shape as
// tiptapLineHeight.js: a global node attribute rendered as margin-left, in
// fixed 32px steps (never a freeform value) so the sanitizer hook in
// src/lib/blog.js can validate against a known-safe numeric range.
const INDENT_STEP_PX = 32;
export const MAX_INDENT = 5;

export const Indent = Extension.create({
  name: "indent",

  addOptions() {
    return { types: ["paragraph", "heading"] };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) => {
              const px = parseInt(element.style.marginLeft || "0", 10);
              return Number.isFinite(px) && px > 0 ? Math.round(px / INDENT_STEP_PX) : 0;
            },
            renderHTML: (attributes) => {
              if (!attributes.indent) return {};
              return { style: `margin-left: ${attributes.indent * INDENT_STEP_PX}px` };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    const changeIndent =
      (delta) =>
      ({ tr, state, dispatch }) => {
        const { selection } = state;
        const { from, to } = selection;
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (this.options.types.includes(node.type.name)) {
            const current = node.attrs.indent || 0;
            const next = Math.min(MAX_INDENT, Math.max(0, current + delta));
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
          }
        });
        if (dispatch) dispatch(tr);
        return true;
      };
    return {
      increaseIndent: () => changeIndent(1),
      decreaseIndent: () => changeIndent(-1),
    };
  },
});
