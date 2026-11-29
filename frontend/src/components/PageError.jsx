import { AlertTriangle, RotateCcw } from "lucide-react";

export default function PageError({
  title = "We couldn't load this page",
  message = "Please check your connection and try again.",
  onRetry,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-100 bg-rose-50/60 px-6 py-14 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-rose-500 shadow-sm">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-rose-950">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-rose-700/80">{message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="btn btn-secondary mt-5">
          <RotateCcw className="h-4 w-4" />
          Try again
        </button>
      ) : null}
    </div>
  );
}
