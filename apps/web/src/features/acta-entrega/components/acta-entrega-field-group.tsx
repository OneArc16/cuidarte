import { type ReactNode } from "react";

type ActaEntregaFieldGroupProps = {
  children: ReactNode;
  error?: string | undefined;
  hint?: string | undefined;
  label: string;
};

export function ActaEntregaFieldGroup({
  children,
  error,
  hint,
  label,
}: ActaEntregaFieldGroupProps) {
  return (
    <label className="alimentacion-form-field acta-entrega-form-field">
      <span>{label}</span>
      {children}
      {hint !== undefined && error === undefined ? <small>{hint}</small> : null}
      {error !== undefined ? (
        <span className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}
