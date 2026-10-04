// Тонкая обёртка над <button>: вариант задаёт класс .wb-btn--{variant}
// (все стили живут в app/globals.css).
import type { ComponentPropsWithoutRef } from "react";

type Variant = "primary" | "ghost" | "danger";
export type ButtonProps = ComponentPropsWithoutRef<"button"> & { variant?: Variant };

export function Button({ variant = "primary", className, type = "button", ...rest }: ButtonProps) {
  const cls = className ? `wb-btn wb-btn--${variant} ${className}` : `wb-btn wb-btn--${variant}`;
  return <button type={type} className={cls} {...rest} />;
}
