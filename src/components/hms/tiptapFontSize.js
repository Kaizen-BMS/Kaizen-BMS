"use client";

import { Extension } from "@tiptap/core";

// No official Tiptap font-size extension exists — same gap as line spacing
// (tiptapLineHeight.js), but this one attaches to the existing "textStyle"
// mark (@tiptap/extension-text-style) instead of a node attribute, the
// exact mechanism the official Color/FontFamily extensions already use —
// so size, color and font family all end up on ONE merged <span style="...">
// per run of text, never three competing spans.
export const FONT_SIZES = ["12px", "14px", "16px", "18px", "20px", "24px", "28px", "32px", "36px", "48px"];

export const FontSize = Extension.create({
  name: "fontSize",

  addOptions() {
    return { types: ["textStyle"] };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => element.style.fontSize || null,
            renderHTML: (attributes) => {
              if (!attributes.fontSize) return {};
              return { style: `font-size: ${attributes.fontSize}` };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setFontSize:
        (fontSize) =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontSize }).run(),
      unsetFontSize:
        () =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
});
