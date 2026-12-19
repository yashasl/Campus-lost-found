import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import AuthLayout from "../../layouts/AuthLayout";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../api/client";
import { Spinner } from "../../components/Spinner";

const INITIAL_FORM = {
  full_name: "",
  email: "",
  department: "",
  role: "student",
  password: "",
  confirmPassword: "",
};

function validate(form) {
  if (form.full_name.trim().length < 2) return "Please enter your full name.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) return "Please enter a valid email address.";
  if (form.password.length < 8) return "Password must be at least 8 characters long.";
  if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
    return "Password must contain at least one letter and one number.";
  }
  if (form.password !== form.confirmPassword) return "Passwords do not match.";
  return "";
}

export default function Signup() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (user) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/app/dashboard"} replace />;
  }

  const handleChange = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const problem = validate(form);
    if (problem) {
      setError(problem);
      return;
    }
    setSubmitting(true);
    try {
      const created = await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        department: form.department.trim() || null,
        role: form.role,
        password: form.password,
      });
      toast.success("Account created", `Welcome to Campus Lost & Found, ${created.full_name}.`);
      navigate(location.state?.from || "/app/dashboard", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "We could not create your account. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-ink-950">Create your account</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Join your campus community to report and recover lost belongings.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="full_name" className="label">Full name</label>
            <input
              id="full_name"
              name="full_name"
              autoComplete="name"
              required
              value={form.full_name}
              onChange={handleChange}
              className="input"
              placeholder="Aisha Sharma"
            />
          </div>

          <div>
            <label htmlFor="email" className="label">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={handleChange}
              className="input"
              placeholder="you@campus.edu"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="role" className="label">I am a</label>
              <select id="role" name="role" value={form.role} onChange={handleChange} className="input">
                <option value="student">Student</option>
                <option value="faculty">Faculty / Staff</option>
              </select>
            </div>
            <div>
              <label htmlFor="department" className="label">Department (optional)</label>
              <input
                id="department"
                name="department"
                value={form.department}
                onChange={handleChange}
                className="input"
                placeholder="Computer Science"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="label">Password</label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={form.password}
                onChange={handleChange}
                className="input pr-11"
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">Use at least one letter and one number.</p>
          </div>

          <div>
            <label htmlFor="confirmPassword" className="label">Confirm password</label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={form.confirmPassword}
              onChange={handleChange}
              className="input"
              placeholder="Repeat your password"
            />
          </div>

          {error ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">
              {error}
            </p>
          ) : null}

          <button type="submit" disabled={submitting} className="btn btn-primary w-full py-3">
            {submitting ? <Spinner className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {submitting ? "Creating account…" : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link to="/login" state={location.state} className="link">Sign in</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
