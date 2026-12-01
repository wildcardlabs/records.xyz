import { createCn } from "cn/config"

/**
 * cn with this app's theme: the type scale and corner sizes in index.css. Without these, merging
 * reads `text-caption` as a colour and drops it next to `text-soft` (and the same for corners).
 * `import { cn } from "cn"` resolves here (vite.config.ts, tsconfig.app.json).
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: ["caption", "footnote", "sub", "body", "title3", "title2", "title1", "display"] }],
      rounded: [{ rounded: ["inner", "box", "card"] }],
      "rounded-t": [{ "rounded-t": ["inner", "box", "card"] }],
    },
  },
})
