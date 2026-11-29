import { useState } from "react";
import { signInWithPopup } from "firebase/auth";
import { AlertTriangle } from "lucide-react";
import { auth, googleProvider, isFirebaseConfigured } from "../lib/firebase";
import { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";
import { Spinner } from "./Spinner";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 18.9 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.6 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.6l6.2 5.2C41 35.6 44 30.3 44 24c0-1.3-.1-2.6-.4-3.9z"
      />
    </svg>
  );
}

export default function GoogleSignInButton({ onToken, disabled = false }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  if (!isFirebaseConfigured) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Google sign-in is not configured. Add your Firebase web keys to{" "}
          <code className="rounded bg-amber-100 px-1">frontend/.env</code> and restart the dev server.
        </span>
      </div>
    );
  }

  const handleClick = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const idToken = await result.user.getIdToken();
      await onToken(idToken);
    } catch (error) {
      if (
        error?.code === "auth/popup-closed-by-user" ||
        error?.code === "auth/cancelled-popup-request"
      ) {
        return;
      }
      let message = getErrorMessage(error, "We could not complete Google sign-in. Please try again.");
      if (error?.code === "auth/unauthorized-domain") {
        message = "This domain is not authorized in Firebase. Add localhost under Authentication → Settings → Authorized domains.";
      } else if (error?.code === "auth/operation-not-allowed") {
        message = "Google sign-in is not enabled in Firebase Authentication.";
      }
      toast.error("Google sign-in failed", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || loading}
      className="inline-flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading ? <Spinner className="h-5 w-5" /> : <GoogleMark />}
      {loading ? "Connecting to Google…" : "Continue with Google"}
    </button>
  );
}
