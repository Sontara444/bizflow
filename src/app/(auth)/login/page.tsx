"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { RiStackLine } from "react-icons/ri";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState("Management");
  const [jobTitle, setJobTitle] = useState("System Administrator");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSetupStatus() {
      try {
        const res = await fetch("/api/auth/setup-status", { cache: "no-store" });
        const data = (await res.json()) as {
          needsSetup?: boolean;
          error?: string;
        };
        if (!res.ok) {
          if (active) {
            setDbError(
              data.error ?? "Database connection error. Check MongoDB Atlas."
            );
          }
          return;
        }
        if (active) {
          setDbError(null);
          setNeedsSetup(Boolean(data.needsSetup));
        }
      } catch {
        if (active) {
          setDbError("Unable to reach server status endpoint.");
        }
      } finally {
        if (active) {
          setCheckingSetup(false);
        }
      }
    }

    checkSetupStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const endpoint = needsSetup ? "/api/auth/setup" : "/api/auth/login";
      const payload = needsSetup
        ? { name, email, password, department, jobTitle }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        error?: string;
        user?: { name: string };
      };

      if (!res.ok) {
        toast.error(data.error ?? "Authentication failed.");
        return;
      }

      toast.success(
        needsSetup
          ? `Welcome to BizFlow, ${data.user?.name ?? "Admin"}!`
          : `Welcome back, ${data.user?.name ?? ""}!`
      );
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Unable to reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F7FB] bg-[radial-gradient(ellipse_at_top_right,rgba(113,75,103,0.06),transparent_50%)] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-13 w-13 items-center justify-center rounded-2xl border border-[#714B67]/15 bg-[#F7F1F5] text-[#714B67] shadow-xs">
            <RiStackLine className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
            {needsSetup ? "Initialize BizFlow ERP" : "Sign in to BizFlow ERP"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {needsSetup
              ? "No employees exist yet. Create your first Administrator account to get started."
              : "Enter your company credentials to access your workspace."}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/75 bg-white/95 p-6 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-8">
          {checkingSetup ? (
            <div className="flex items-center justify-center py-10 text-sm text-slate-500">
              <div className="mr-2.5 h-4 w-4 animate-spin rounded-full border-2 border-[#714B67] border-t-transparent" />
              Checking workspace status...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {dbError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800">
                  <strong>Database Connection Error:</strong> {dbError}
                </div>
              )}

              {needsSetup && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#714B67]/20 bg-[#F5EFF3] p-3 text-xs text-[#5E3D55]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#714B67]" />
                  <span>
                    First-time setup: this account will be created with full{" "}
                    <strong>Admin</strong> permissions.
                  </span>
                </div>
              )}

              {needsSetup && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="name"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="name"
                      name="name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Morgan"
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-slate-700"
                >
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      needsSetup ? "new-password" : "current-password"
                    }
                    required
                    minLength={needsSetup ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      needsSetup
                        ? "Create a password (min 8 chars)"
                        : "Enter your password"
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
              </div>

              {needsSetup && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="department"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Department
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="department"
                        type="text"
                        required
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="jobTitle"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Job Title
                    </label>
                    <div className="relative">
                      <Briefcase className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="jobTitle"
                        type="text"
                        required
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex h-10 w-full items-center justify-center rounded-xl bg-[#714B67] px-4 text-sm font-medium text-white shadow-[0_2px_8px_rgba(113,75,103,0.22)] transition-all hover:bg-[#5E3D55] focus:ring-3 focus:ring-[#714B67]/25 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting
                  ? needsSetup
                    ? "Creating Admin Account..."
                    : "Signing In..."
                  : needsSetup
                    ? "Create Admin & Continue"
                    : "Sign In"}
              </button>
            </form>
          )}
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-[#714B67]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to BizFlow App Hub</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
