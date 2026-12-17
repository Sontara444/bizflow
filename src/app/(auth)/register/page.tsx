"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { toast } from "sonner";
import { AuthCardShell } from "@/components/auth/AuthCardShell";

interface FormErrors {
  name?: string;
  companyName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validateForm = (): FormErrors => {
    const nextErrors: FormErrors = {};

    if (!name.trim()) {
      nextErrors.name = "Full name is required.";
    } else if (name.trim().length < 2) {
      nextErrors.name = "Full name must be at least 2 characters.";
    }

    if (!companyName.trim()) {
      nextErrors.companyName = "Company name is required.";
    } else if (companyName.trim().length < 2) {
      nextErrors.companyName = "Company name must be at least 2 characters.";
    }

    if (!email.trim()) {
      nextErrors.email = "Work email is required.";
    } else if (!EMAIL_REGEX.test(email.trim())) {
      nextErrors.email = "Please enter a valid work email address.";
    }

    if (!password) {
      nextErrors.password = "Password is required.";
    } else if (password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters long.";
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Please confirm your password.";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    return nextErrors;
  };

  const clearFieldError = (field: keyof FormErrors) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (serverError) {
      setServerError(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          companyName: companyName.trim(),
          email: email.trim(),
          password,
          confirmPassword,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        user?: { name: string };
        company?: { name: string };
      };

      if (!res.ok) {
        const message = data.error ?? "Unable to create your account.";
        setServerError(message);
        toast.error(message);
        return;
      }

      toast.success(
        `Welcome to BizFlow, ${data.user?.name ?? name.trim()}! ${data.company?.name ?? companyName.trim()} is ready.`
      );
      router.push("/dashboard");
      router.refresh();
    } catch {
      const message = "Unable to reach the server. Please try again.";
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      title="Create your BizFlow account"
      subtitle="Register your company workspace and start managing operations."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800">
            {serverError}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="register-name"
            className="block text-sm font-medium text-slate-700"
          >
            Full Name
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearFieldError("name");
              }}
              placeholder="Alex Morgan"
              aria-invalid={Boolean(errors.name)}
              className={`h-10 w-full rounded-lg border bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                errors.name
                  ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                  : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
              }`}
            />
          </div>
          {errors.name && (
            <p className="text-xs text-rose-600">{errors.name}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="register-company"
            className="block text-sm font-medium text-slate-700"
          >
            Company Name
          </label>
          <div className="relative">
            <Building2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-company"
              name="companyName"
              type="text"
              autoComplete="organization"
              required
              value={companyName}
              onChange={(e) => {
                setCompanyName(e.target.value);
                clearFieldError("companyName");
              }}
              placeholder="Acme Industries"
              aria-invalid={Boolean(errors.companyName)}
              className={`h-10 w-full rounded-lg border bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                errors.companyName
                  ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                  : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
              }`}
            />
          </div>
          {errors.companyName && (
            <p className="text-xs text-rose-600">{errors.companyName}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="register-email"
            className="block text-sm font-medium text-slate-700"
          >
            Work Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError("email");
              }}
              placeholder="name@company.com"
              aria-invalid={Boolean(errors.email)}
              className={`h-10 w-full rounded-lg border bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                errors.email
                  ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                  : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
              }`}
            />
          </div>
          {errors.email && (
            <p className="text-xs text-rose-600">{errors.email}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="register-password"
            className="block text-sm font-medium text-slate-700"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearFieldError("password");
              }}
              placeholder="Create a password (min 8 chars)"
              aria-invalid={Boolean(errors.password)}
              className={`h-10 w-full rounded-lg border bg-white pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                errors.password
                  ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                  : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-rose-600">{errors.password}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="register-confirm-password"
            className="block text-sm font-medium text-slate-700"
          >
            Confirm Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearFieldError("confirmPassword");
              }}
              placeholder="Re-enter your password"
              aria-invalid={Boolean(errors.confirmPassword)}
              className={`h-10 w-full rounded-lg border bg-white pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                errors.confirmPassword
                  ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                  : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs text-rose-600">{errors.confirmPassword}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-10 w-full items-center justify-center rounded-xl bg-[#714B67] px-4 text-sm font-medium text-white shadow-[0_2px_8px_rgba(113,75,103,0.22)] transition-all hover:bg-[#5E3D55] focus:ring-3 focus:ring-[#714B67]/25 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Creating Account..." : "Create Account"}
        </button>
      </form>

      <div className="mt-5 border-t border-slate-100 pt-4 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[#714B67] transition-colors hover:text-[#5E3D55] hover:underline"
        >
          Sign In
        </Link>
      </div>
    </AuthCardShell>
  );
}
