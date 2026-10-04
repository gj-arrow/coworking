// Поле формы: label + инпут (передаётся как children) + необязательный текст ошибки.
// Тексты label/error приходят из t() вызова — компонент сам ничего не переводит.
import type { ReactNode } from "react";

export type FieldProps = { label: string; id?: string; error?: string; className?: string; children: ReactNode };

export function Field({ label, id, error, className, children }: FieldProps) {
  return (
    <div className={className ? `wb-field ${className}` : "wb-field"}>
      <label className="wb-label" htmlFor={id}>{label}</label>
      {children}
      {error ? <span className="wb-error">{error}</span> : null}
    </div>
  );
}
