// Карточка «бенто»: льняной фон, радиус и тень из токенов.
import type { ReactNode } from "react";

export type CardProps = { className?: string; children: ReactNode };

export function Card({ className, children }: CardProps) {
  return <div className={className ? `wb-card ${className}` : "wb-card"}>{children}</div>;
}
