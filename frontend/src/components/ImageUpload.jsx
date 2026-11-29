import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, UploadCloud } from "lucide-react";
import { assetUrl } from "../api/client";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 5 * 1024 * 1024;

export default function ImageUpload({
  file,
  existingUrl,
  removeExisting = false,
  onChange,
  onRemoveExisting,
}) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (file) {
      const objectUrl = URL.createObjectURL(file);
      setPreview(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    if (!removeExisting && existingUrl) {
      setPreview(assetUrl(existingUrl));
      return undefined;
    }
    setPreview(null);
    return undefined;
  }, [file, existingUrl, removeExisting]);

  const pickFile = (candidate) => {
    setError("");
    if (!candidate) return;
    if (!ACCEPTED.includes(candidate.type)) {
      setError("Choose a JPG, PNG, WebP or GIF image.");
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setError("The image must be smaller than 5 MB.");
      return;
    }
    onChange(candidate);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    pickFile(event.dataTransfer.files?.[0]);
  };

  const clear = () => {
    setError("");
    onChange(null);
    if (inputRef.current) inputRef.current.value = "";
    if (existingUrl && !file) onRemoveExisting?.();
  };

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative flex min-h-44 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition ${
          dragging
            ? "border-primary-500 bg-primary-50"
            : "border-slate-200 bg-slate-50/70 hover:border-primary-300 hover:bg-primary-50/40"
        }`}
      >
        {preview ? (
          <>
            <img src={preview} alt="Item preview" className="h-52 w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-ink-950/75 to-transparent p-3">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => inputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Replace
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={clear}
                aria-label="Remove image"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center px-6 py-10 text-center"
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-primary-600 shadow-sm">
              <UploadCloud className="h-6 w-6" />
            </span>
            <span className="mt-3 text-sm font-semibold text-slate-700">
              Click to upload or drag an image here
            </span>
            <span className="mt-1 text-xs text-slate-400">JPG, PNG, WebP or GIF · up to 5 MB</span>
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          className="hidden"
          onChange={(event) => pickFile(event.target.files?.[0])}
        />
      </div>
      {error ? <p className="mt-2 text-xs font-medium text-rose-600">{error}</p> : null}
    </div>
  );
}
