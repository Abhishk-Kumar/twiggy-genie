"use client";

// Small, dependency-free markdown renderer. Produces React elements only
// (no dangerouslySetInnerHTML / raw HTML). Handles the subset the agent
// emits: bold, italic, inline code, bullet lists and line breaks.
export function Markdown({ text }: { text: string }) {
  if (!text) return null;
  const blocks = text.split("\n\n").filter((b) => b.length > 0);
  return (
    <>
      {blocks.map((block, bi) => {
        const isList = block
          .split("\n")
          .every((line) => line.trim() === "" || /^\s*[-*]\s/.test(line));
        if (isList) {
          const items = block
            .split("\n")
            .filter((line) => /^\s*[-*]\s/.test(line))
            .map((line) => line.replace(/^\s*[-*]\s/, "").trim());
          return (
            <ul key={bi} className="list-disc pl-5 space-y-1 text-sm text-ink">
              {items.map((item, ii) => (
                <li key={ii} className="whitespace-pre-wrap">
                  <Inline key={ii}>{item}</Inline>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bi} className="text-sm text-ink whitespace-pre-wrap">
            <Inline>{block}</Inline>
          </p>
        );
      })}
    </>
  );
}

function Inline({ children }: { children: string }) {
  const parts = children.split(/(\*\*[^*]+?\*\*|\*[^*]+?\*|`[^`]+?`)/);
  return (
    <span className="whitespace-pre-wrap">
      {parts.map((part, i) => {
        if (!part) return null;
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return (
            <span key={i} className="font-semibold text-ink">
              {part.slice(2, -2)}
            </span>
          );
        }
        if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
          return (
            <span key={i} className="italic text-ink">
              {part.slice(1, -1)}
            </span>
          );
        }
        if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
          return (
            <code key={i} className="font-mono text-xs bg-paper-deep px-1 py-0.5 rounded text-ink">
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}
