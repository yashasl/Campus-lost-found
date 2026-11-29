import { initials } from "../lib/format";

const SIZES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
};

export default function Avatar({ name, size = "md", dark = false, className = "" }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${
        dark ? "bg-white/10 text-white ring-1 ring-white/15" : "bg-primary-100 text-primary-700"
      } ${SIZES[size] || SIZES.md} ${className}`}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
