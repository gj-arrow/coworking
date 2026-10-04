// Бейдж статуса: green — «есть место», amber — «занято/внимание».
// Зелёный используется ТОЛЬКО для смысла «есть место» (спека §4).
import type { ReactNode } from "react";

type Tone = "green" | "amber";
export type BadgeProps = { tone?: Tone; className?: string; children: ReactNode };

export function Badge({ tone = "green", className, children }: BadgeProps) {
  const cls = className ? `wb-badge wb-badge--${tone} ${className}` : `wb-badge wb-badge--${tone}`;
  return <span className={cls}>{children}</span>;
}
