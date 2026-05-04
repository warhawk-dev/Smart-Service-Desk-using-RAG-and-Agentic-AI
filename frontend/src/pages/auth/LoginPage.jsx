import { useState, useEffect } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { login as apiLogin } from "../../api/authApi";
import { useAuth } from "../../context/AuthContext";
import { toast } from "sonner";
import { MdVisibility, MdVisibilityOff, MdBlock } from "react-icons/md";
import { AiOutlineLoading } from "react-icons/ai";

const CUSTOMER_ONLY_PATHS = ["/customer/tickets/new", "/customer/tickets", "/dashboard/customer"];
const ROLE_DASHBOARDS = { customer: "/dashboard/customer", agent: "/dashboard/agent", admin: "/dashboard/admin" };

function validate({ email, password }) {
  const errors = {};
  if (!email.trim())
    errors.email = "Email is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors.email = "Enter a valid email address.";
  if (!password)
    errors.password = "Password is required.";
  return errors;
}

const isCustomerOnlyPath = (path) => CUSTOMER_ONLY_PATHS.some((p) => path.startsWith(p));

const inputClassName = "w-full px-3 py-3 rounded-xl border text-sm text-gray-900 outline-none transition-colors";

export default function LoginPage() {
  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [fieldErrors, setFieldErrors]   = useState({});
  const [restricted, setRestricted]     = useState(false);
  const [loading, setLoading]           = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login, user: currentUser }    = useAuth();
  const navigate                        = useNavigate();
  const [searchParams]                  = useSearchParams();
  const nextPath                        = searchParams.get("next");

  const fieldClass = (key) =>
    `${inputClassName} ${fieldErrors[key] ? "border-red-300 bg-red-50" : "border-gray-200 bg-white focus:border-gray-400"}`;

  useEffect(() => {
    if (!currentUser || !nextPath) return;
    if (isCustomerOnlyPath(nextPath)) {
      if (currentUser.role === "customer") {
        navigate(nextPath, { replace: true });
      } else {
        setRestricted(true);
      }
    } else {
      navigate(ROLE_DASHBOARDS[currentUser.role] || "/", { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (e) => {
    e.preventDefault();
    setRestricted(false);
    const errors = validate({ email, password });
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setLoading(true);
    try {
      const res = await apiLogin(email, password);
      const user = res.data.user;
      login(user);

      if (nextPath && isCustomerOnlyPath(nextPath)) {
        if (user.role === "customer") {
          navigate(nextPath);
        } else {
          setRestricted(true);
        }
        return;
      }

      navigate(ROLE_DASHBOARDS[user.role] || "/");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const clearFieldError = (field) => {
    if (fieldErrors[field]) setFieldErrors((prev) => ({ ...prev, [field]: "" }));
  };

  if (restricted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-900 to-emerald-700 p-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-11 max-w-[440px] w-full text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-red-50 border-2 border-red-200 flex items-center justify-center mx-auto mb-5">
            <MdBlock size={30} className="text-red-600" />
          </div>
          <h2 className="text-gray-900 text-xl font-extrabold mb-2.5">Access Restricted</h2>
          <p className="text-gray-600 text-sm leading-relaxed mb-7">
            Submitting tickets is available to <strong>customers only</strong>.
            Admin and agent accounts cannot raise tickets through this portal.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              onClick={() => navigate("/dashboard/" + (JSON.parse(localStorage.getItem("ssd_user"))?.role || ""))}
              className="w-full py-3 rounded-xl font-bold text-sm bg-emerald-900 text-white border-none cursor-pointer hover:opacity-90"
            >
              Go to My Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-900 to-emerald-700 p-6">
      <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-10 w-full max-w-[440px]">
        <Logo navigate={navigate} />

        <div className="mb-9 mt-6">
          <h2 className="text-gray-900 text-2xl font-extrabold mb-1.5">Welcome back</h2>
          <p className="text-gray-500 text-sm">
            {nextPath
              ? "Sign in with your customer account to continue"
              : "Sign in to your account to continue"}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Email address</label>
            <input
              type="email" value={email} autoFocus placeholder="you@example.com"
              onChange={(e) => { setEmail(e.target.value); clearFieldError("email"); }}
              className={fieldClass("email")}
            />
            <FieldError msg={fieldErrors.email} />
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"} value={password} placeholder="••••••••"
                onChange={(e) => { setPassword(e.target.value); clearFieldError("password"); }}
                className={`${fieldClass("password")} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <MdVisibilityOff size={16} /> : <MdVisibility size={16} />}
              </button>
            </div>
            <FieldError msg={fieldErrors.password} />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3.5 rounded-xl mt-2 font-bold text-sm text-white border-none flex items-center justify-center gap-2 transition-opacity ${loading ? "bg-slate-400 cursor-not-allowed" : "bg-emerald-900 cursor-pointer hover:opacity-90 shadow-lg"}`}
          >
            {loading
              ? <><AiOutlineLoading size={16} className="animate-spin" /><span>Signing in…</span></>
              : <span>Sign In</span>}
          </button>
        </form>

        <div className="mt-7 pt-6 border-t border-gray-100 flex flex-col gap-3.5 items-center">
          <p className="m-0 text-sm text-gray-500">
            Don't have an account?{" "}
            <Link to="/register" className="text-gray-800 font-bold no-underline">Create one free</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function Logo({ navigate }) {
  return (
    <div onClick={() => navigate("/")} className="flex items-center gap-3 cursor-pointer w-fit">
      <div className="w-10 h-10 rounded-xl bg-emerald-300 flex items-center justify-center font-extrabold text-lg text-emerald-900">
        S
      </div>
      <span className="font-bold text-lg text-emerald-900">Smart Service Desk</span>
    </div>
  );
}

function FieldError({ msg }) {
  if (!msg) return null;
  return (
    <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 mt-1.5">
      <span className="text-red-600 text-xs">⚠ {msg}</span>
    </div>
  );
}
