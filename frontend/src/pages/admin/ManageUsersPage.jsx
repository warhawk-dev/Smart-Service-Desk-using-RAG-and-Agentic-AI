import { useEffect, useState } from "react";
import Sidebar from "../../components/common/Sidebar";
import { getUsers, toggleUser } from "../../api/adminApi";
import { toast } from "sonner";
import { MdPeople, MdSearch, MdToggleOn, MdToggleOff } from "react-icons/md";

export default function ManageUsersPage() {
  const [users, setUsers]   = useState([]);
  const [search, setSearch] = useState("");

  const loadUsers = () => getUsers(search || undefined).then((res) => setUsers(res.data));
  useEffect(() => { loadUsers(); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggle = async (userId) => {
    const target = users.find((user) => user.user_id === userId);
    try {
      await toggleUser(userId);
      loadUsers();
      toast.success(`${target?.name || "User"} has been ${target?.is_active ? "disabled" : "enabled"}.`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to update user status.");
    }
  };

  return (
    <div className="layout">
      <Sidebar />
      <div className="main-content">
        <div className="page-header">
          <h1><MdPeople size={22} className="text-gray-800" /> Manage Users</h1>
        </div>

        <div className="card p-7">
          <div className="flex items-center gap-2 mb-5 px-3 py-2 border border-gray-200 rounded-lg bg-white max-w-xs">
            <MdSearch size={17} className="text-gray-400 shrink-0" />
            <input
              placeholder="Search by name or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 border-none outline-none text-sm bg-transparent text-gray-900"
            />
          </div>

          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.user_id}>
                  <td className="font-medium">{user.name}</td>
                  <td className="text-gray-600">{user.email}</td>
                  <td className="text-gray-600 capitalize">{user.role}</td>
                  <td>
                    <span className={`badge ${user.is_active ? "badge-closed" : "badge-high"}`}>
                      {user.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <button
                      className={`btn ${user.is_active ? "btn-danger" : "btn-success"} py-1 px-3 text-xs gap-1`}
                      onClick={() => handleToggle(user.user_id)}
                    >
                      {user.is_active ? <MdToggleOff size={14} /> : <MdToggleOn size={14} />}
                      {user.is_active ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan={5} className="text-center text-gray-500 py-10">No users found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
