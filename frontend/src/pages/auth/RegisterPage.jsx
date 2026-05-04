import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { registerCustomer } from "../../api/authApi";
import { toast } from "sonner";
import { MdVisibility, MdVisibilityOff } from "react-icons/md";
import { AiOutlineLoading } from "react-icons/ai";

function validate({ name, email, password, confirmPassword }) {
  const errors = {};
  if (!name.trim())
    errors.name = "Full name is required.";
  else if (name.trim().length < 2)
    errors.name = "Name must be at least 2 characters.";

  if (!email.trim())
    errors.email = "Email address is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors.email = "Enter a valid email address.";

  if (!password)
    errors.password = "Password is required.";
  else if (password.length < 6)
    errors.password = "Password must be at least 6 characters.";
  else if (password.length > 15)
    errors.password = "Password must be at most 15 characters.";
  else if (!/[A-Z]/.test(password))
    errors.password = "Must contain at least one uppercase letter.";
  else if (!/[0-9]/.test(password))
    errors.password = "Must contain at least one number.";
  else if (!password.includes("@"))
    errors.password = "Must contain '@'.";

  if (!confirmPassword)
    errors.confirmPassword = "Please confirm your password.";
  else if (password && confirmPassword !== password)
    errors.confirmPassword = "Passwords do not match.";

  return errors;
}

const inputClassName = "w-full px-3 py-3 rounded-xl border text-sm text-gray-900 outline-none transition-colors";

export default function RegisterPage() {
  const [form, setForm]               = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading]         = useState(false);
  const [showPassword, setShowPassword]               = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigate  = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    if (name === "password" && fieldErrors.confirmPassword === "Passwords do not match.")
      setFieldErrors((prev) => ({ ...prev, confirmPassword: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setLoading(true);
    try {
      await registerCustomer(form.name, form.email, form.password);
      toast.success("Account created successfully! Redirecting to login…");
      setTimeout(() => navigate("/login"), 1800);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fieldClass = (key) =>
    `${inputClassName} ${fieldErrors[key] ? "border-red-300 bg-red-50" : "border-gray-200 bg-white focus:border-gray-400"}`;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-900 to-emerald-700 p-6">
      <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-10 w-full max-w-[500px]">
        <Logo navigate={navigate} />

        <div className="mb-7 mt-6">
          <h2 className="text-gray-900 text-2xl font-extrabold mb-1.5">Create account</h2>
          <p className="text-gray-500 text-sm">Fill in the details below to get started for free</p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Full name</label>
            <input
              type="text" name="name" value={form.name} autoFocus placeholder="John Smith"
              onChange={handleChange}
              className={fieldClass("name")}
            />
            <FieldError msg={fieldErrors.name} />
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Email address</label>
            <input
              type="email" name="email" value={form.email} placeholder="you@example.com"
              onChange={handleChange}
              className={fieldClass("email")}
            />
            <FieldError msg={fieldErrors.email} />
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"} name="password" value={form.password}
                placeholder="••••••••"
                onChange={handleChange}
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
            {!fieldErrors.password && (
              <p className="text-xs text-gray-500 mt-1">6–15 chars, one uppercase, one number, one @</p>
            )}
            <FieldError msg={fieldErrors.password} />
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Confirm password</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"} name="confirmPassword" value={form.confirmPassword}
                placeholder="••••••••"
                onChange={handleChange}
                className={`${fieldClass("confirmPassword")} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showConfirmPassword ? <MdVisibilityOff size={16} /> : <MdVisibility size={16} />}
              </button>
            </div>
            <FieldError msg={fieldErrors.confirmPassword} />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3.5 rounded-xl mt-1.5 font-bold text-sm text-white border-none flex items-center justify-center gap-2 transition-opacity ${loading ? "bg-slate-400 cursor-not-allowed" : "bg-emerald-900 cursor-pointer hover:opacity-90 shadow-lg"}`}
          >
            {loading
              ? <><AiOutlineLoading size={16} className="animate-spin" /><span>Creating account…</span></>
              : <span>Create Account</span>}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-gray-100 flex flex-col gap-3 items-center">
          <p className="m-0 text-sm text-gray-500">
            Already have an account?{" "}
            <Link to="/login" className="text-gray-800 font-bold no-underline">Sign in</Link>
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
