"use client";

import { Extension } from "@tiptap/core";

// No official Tiptap extension for line spacing exists (unlike bold/align,
// which ship as real extensions) — this is the standard small custom
// extension pattern for it: a global node attribute rendered as an inline
// style, same mechanism @tiptap/extension-text-align already uses for
// text-align, so the sanitizer's "style" allowlist (blog.js) covers both
// with one rule.
export const LINE_HEIGHTS = ["1", "1.15", "1.5", "2"];
const DEFAULT_LINE_HEIGHT = null;

export const LineHeight = Extension.create({
  name: "lineHeight",

  addOptions() {
    return { types: ["paragraph", "heading"], defaultLineHeight: DEFAULT_LINE_HEIGHT };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          lineHeight: {
            default: this.options.defaultLineHeight,
            parseHTML: (element) => element.style.lineHeight || this.options.defaultLineHeight,
            renderHTML: (attributes) => {
              if (!attributes.lineHeight) return {};
              return { style: `line-height: ${attributes.lineHeight}` };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setLineHeight:
        (lineHeight) =>
        ({ tr, state, dispatch }) => {
          const { selection } = state;
          const { from, to } = selection;
          state.doc.nodesBetween(from, to, (node, pos) => {
            if (this.options.types.includes(node.type.name)) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, lineHeight });
            }
          });
          if (dispatch) dispatch(tr);
          return true;
        },
      unsetLineHeight:
        () =>
        ({ tr, state, dispatch }) => {
          const { selection } = state;
          const { from, to } = selection;
          state.doc.nodesBetween(from, to, (node, pos) => {
            if (this.options.types.includes(node.type.name)) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, lineHeight: this.options.defaultLineHeight });
            }
          });
          if (dispatch) dispatch(tr);
          return true;
        },
    };
  },
});
