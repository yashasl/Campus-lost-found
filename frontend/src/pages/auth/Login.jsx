import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import AuthLayout from "../../layouts/AuthLayout";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import GoogleSignInButton from "../../components/GoogleSignInButton";

export default function Login() {
  const { user, googleLogin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  if (user) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/app/dashboard"} replace />;
  }

  const handleToken = async (idToken) => {
    const loggedIn = await googleLogin(idToken);
    toast.success("Welcome to Campus Lost & Found", `Signed in as ${loggedIn.full_name}.`);
    const fallback = loggedIn.role === "admin" ? "/admin" : "/app/dashboard";
    navigate(location.state?.from || fallback, { replace: true });
  };

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-ink-950">Sign in</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Use your campus Google account to report items, track claims and review potential matches.
        </p>

        <div className="mt-6">
          <GoogleSignInButton onToken={handleToken} />
        </div>

        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
          <span>
            Accounts are created automatically on your first sign-in. Administrator access is
            configured by the platform team.
          </span>
        </div>

        <p className="mt-6 text-center text-sm text-slate-500">
          <Link to="/" className="link">Back to home</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
