const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escape text for HTML or XML, as element text or inside a quoted attribute. */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITIES[c]!);
