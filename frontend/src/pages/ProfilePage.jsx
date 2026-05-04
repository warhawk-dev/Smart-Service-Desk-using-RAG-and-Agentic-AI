import { useState } from "react";
import Sidebar from "../components/common/Sidebar";
import { updateProfile } from "../api/authApi";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";
import { MdAccountCircle, MdLock, MdSave } from "react-icons/md";

const roleLabel = { customer: "Customer", agent: "Support Agent", admin: "Administrator" };

function validatePasswordChange(currentPw, newPw) {
  if (!currentPw) return "Enter your current password to set a new one.";
  if (newPw.length < 6) return "New password must be at least 6 characters.";
  if (newPw.length > 15) return "New password must be at most 15 characters.";
  if (!/[A-Z]/.test(newPw)) return "New password must contain at least one uppercase letter.";
  if (!/[0-9]/.test(newPw)) return "New password must contain at least one number.";
  if (!newPw.includes("@")) return "New password must contain '@'.";
  return null;
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth();

  const [name, setName]           = useState(user?.name || "");
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw]         = useState("");
  const [saving, setSaving]       = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Name cannot be empty.");
      return;
    }

    if (newPw || currentPw) {
      const pwError = validatePasswordChange(currentPw, newPw);
      if (pwError) { toast.error(pwError); return; }
    }

    const payload = {
      name: name.trim(),
      ...(newPw && currentPw ? { current_password: currentPw, new_password: newPw } : {}),
    };
    setSaving(true);
    try {
      const res = await updateProfile(payload);
      updateUser(res.data.user);
      toast.success("Profile updated successfully.");
      setCurrentPw("");
      setNewPw("");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="layout">
      <Sidebar />
      <div className="main-content">

        <div className="page-header">
          <h1><MdAccountCircle size={22} className="text-gray-800" /> My Profile</h1>
        </div>

        <div className="grid grid-cols-[300px_1fr] gap-6 items-start">

          {/* Left: account details (read-only) */}
          <div className="card p-7">
            <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 pb-4 mb-6 border-b border-gray-100">
              <MdAccountCircle size={18} className="text-gray-800" /> Account Details
            </h3>

            <div className="mb-5">
              <div className="text-[0.72rem] font-bold text-gray-600 uppercase tracking-wider mb-1">Name</div>
              <div className="text-base text-gray-900">{user?.name}</div>
            </div>

            <div className="mb-5">
              <div className="text-[0.72rem] font-bold text-gray-600 uppercase tracking-wider mb-1">Email</div>
              <div className="text-base text-gray-900">{user?.email}</div>
              <div className="text-xs text-gray-500 mt-0.5">Email cannot be changed.</div>
            </div>

            <div className="mb-5">
              <div className="text-[0.72rem] font-bold text-gray-600 uppercase tracking-wider mb-1">Role</div>
              <span className="badge bg-gray-100 text-gray-700 border border-gray-200 capitalize">
                {roleLabel[user?.role] || user?.role}
              </span>
            </div>

            {user?.role === "agent" && (
              <div className="mb-5">
                <div className="text-[0.72rem] font-bold text-gray-600 uppercase tracking-wider mb-1">Department</div>
                {user?.department
                  ? <span className="badge bg-blue-100 text-blue-700 border border-blue-200">{user.department}</span>
                  : <span className="text-gray-500 text-sm">Not assigned</span>
                }
                <div className="text-xs text-gray-500 mt-0.5">Department is set by your administrator.</div>
              </div>
            )}
          </div>

          {/* Right: edit form */}
          <div className="card p-7">
            <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 pb-4 mb-6 border-b border-gray-100">
              <MdLock size={18} className="text-gray-800" /> Edit Profile
            </h3>

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label>Display Name <span className="text-red-500">*</span></label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  maxLength={100}
                  required
                />
              </div>

              <div className="border-t border-gray-100 pt-5 mt-2 mb-5">
                <p className="text-xs text-gray-500 mb-4">
                  Leave password fields blank to keep your current password.
                </p>

                <div className="form-group">
                  <label>Current Password</label>
                  <input
                    type="password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder="Required only when changing password"
                    autoComplete="current-password"
                  />
                </div>

                <div className="form-group">
                  <label>New Password</label>
                  <input
                    type="password"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="6–15 chars, uppercase, number, @"
                    autoComplete="new-password"
                  />
                </div>


              </div>

              <div className="flex gap-3 pt-2 border-t border-gray-100">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <MdSave size={15} /> {saving ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
}
