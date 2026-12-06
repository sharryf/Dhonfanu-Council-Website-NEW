"use client";

/** A dropdown inside a GET form that sends the form as soon as another option is picked. */
export function AutoSubmitSelect({
  name,
  defaultValue,
  label,
  options,
  className = "",
}: {
  name: string;
  defaultValue: string;
  label: string;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <select
      name={name}
      defaultValue={defaultValue}
      aria-label={label}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className={`input py-2 ${className}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
