// Functional iconography: veg/non-veg dot (Indian convention) + spice marks.
// Inline SVG only — no emoji icons.

export function VegDot({ vegType, size = 12 }: { vegType: string; size?: number }) {
  const isVeg = vegType === "veg";
  const color = isVeg ? "var(--color-veg)" : "var(--color-nonveg)";
  const label = isVeg ? "Veg" : vegType === "jain" ? "Jain" : "Non-veg";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="inline-flex items-center justify-center shrink-0"
      style={{
        width: size,
        height: size,
        border: `1.5px solid ${color}`,
        borderRadius: 3,
      }}
    >
      <span
        style={{
          width: size * 0.42,
          height: size * 0.42,
          borderRadius: "50%",
          background: color,
        }}
      />
    </span>
  );
}

export function SpiceMeter({ level, max = 5 }: { level: number; max?: number }) {
  if (level <= 0) return null;
  return (
    <span
      role="img"
      aria-label={`Spice level ${level} of ${max}`}
      title={`Spice ${level}/${max}`}
      className="inline-flex items-end gap-[2px] shrink-0"
    >
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className="w-[3px] rounded-[1px]"
          style={{
            height: 4 + i * 2,
            background:
              i < level ? "var(--color-marigold)" : "var(--color-line-strong)",
          }}
        />
      ))}
    </span>
  );
}

export function AllergenFlags({ allergens, danger = true }: { allergens: string[]; danger?: boolean }) {
  if (!allergens || allergens.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {allergens.map((a) => (
        <span
          key={a}
          className={`font-mono text-[10px] px-1.5 py-px rounded-full border ${
            danger
              ? "border-danger/30 text-danger bg-danger-soft"
              : "border-line text-ink-soft bg-paper-deep"
          }`}
        >
          {a.replace("_", " ")}
        </span>
      ))}
    </span>
  );
}
