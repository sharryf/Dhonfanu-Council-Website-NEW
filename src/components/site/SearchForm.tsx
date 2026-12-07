import { Search } from "lucide-react";

/** Unified search (announcements, news, downloads). Plain GET form — works without JavaScript. */
export function SearchForm({
  placeholder,
  buttonLabel,
  defaultValue = "",
  variant = "hero",
}: {
  placeholder: string;
  buttonLabel: string;
  defaultValue?: string;
  variant?: "hero" | "plain";
}) {
  const hero = variant === "hero";
  return (
    <form
      action="/search"
      role="search"
      className={`flex items-center gap-2 rounded-2xl p-1.5 ${
        variant === "hero"
          ? "bg-navy/30 shadow-lift ring-1 ring-white/40 backdrop-blur-md"
          : "bg-white shadow-card ring-1 ring-navy/10"
      }`}
    >
      <label htmlFor={`q-${variant}`} className="sr-only">
        {buttonLabel}
      </label>
      <Search className={`ms-3 size-5 shrink-0 ${hero ? "text-white" : "text-teal"}`} aria-hidden="true" />
      <input
        id={`q-${variant}`}
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        required
        minLength={2}
        maxLength={80}
        className={`min-w-0 flex-1 bg-transparent px-1 py-2.5 text-base focus:outline-none ${
          hero ? "text-white placeholder:text-white/80" : "text-navy placeholder:text-navy/40"
        }`}
      />
      <button type="submit" className={`btn-primary shrink-0 px-5 py-3 ${hero ? "!bg-aqua !text-navy hover:!bg-white" : ""}`}>
        {buttonLabel}
      </button>
    </form>
  );
}
