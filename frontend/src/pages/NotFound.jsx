import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

export default function NotFound() {
  const { user } = useAuth();
  const home = user ? (user.role === "admin" ? "/admin" : "/app/dashboard") : "/";
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <Logo />
      <div className="mt-10 grid h-16 w-16 place-items-center rounded-2xl bg-primary-50 text-primary-600">
        <Compass className="h-8 w-8" />
      </div>
      <p className="mt-6 text-sm font-bold uppercase tracking-[0.2em] text-primary-600">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink-950">This page wandered off.</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-500">
        The page you are looking for does not exist or may have moved. Let&apos;s get you back to
        campus.
      </p>
      <Link to={home} className="btn btn-primary mt-6">
        <ArrowLeft className="h-4 w-4" />
        {user ? "Back to dashboard" : "Back to home"}
      </Link>
    </div>
  );
}
