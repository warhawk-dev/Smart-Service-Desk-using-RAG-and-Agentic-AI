import { useEffect, useState } from "react";
import Sidebar from "../../components/common/Sidebar";
import { getAgents, createAgent, toggleUser } from "../../api/adminApi";
import { toast } from "sonner";
import { MdSupportAgent, MdSearch, MdToggleOn, MdToggleOff } from "react-icons/md";

const DEPARTMENTS = ["IT", "HR", "Facilities"];

export default function ManageAgentsPage() {
  const [agents, setAgents] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm]     = useState({ name: "", email: "", password: "", department: "" });
  const [errors, setErrors] = useState({});

  const loadAgents = () => getAgents(search || undefined).then((res) => setAgents(res.data));
  useEffect(() => { loadAgents(); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const validate = () => {
    const errs = {};
    if (!form.name.trim())                                      errs.name     = "Name is required.";
    else if (form.name.trim().length < 2)                       errs.name     = "Name must be at least 2 characters.";
    if (!form.email.trim())                                     errs.email    = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))   errs.email    = "Enter a valid email address.";
    if (!form.password)                                         errs.password = "Password is required.";
    else if (form.password.length < 6)                          errs.password = "Password must be at least 6 characters.";
    else if (form.password.length > 15)                         errs.password = "Password must be at most 15 characters.";
    else if (!/[A-Z]/.test(form.password))                      errs.password = "Must contain at least one uppercase letter.";
    else if (!/[0-9]/.test(form.password))                      errs.password = "Must contain at least one number.";
    else if (!form.password.includes("@"))                      errs.password = "Must contain '@'.";
    if (!form.department)                                       errs.department = "Department is required.";
    return errs;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    try {
      await createAgent(form.name, form.email, form.password, form.department);
      toast.success("Agent created successfully.");
      setForm({ name: "", email: "", password: "", department: "" });
      loadAgents();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create agent.");
    }
  };

  const handleToggle = async (userId) => {
    const agent = agents.find((agent) => agent.user_id === userId);
    try {
      await toggleUser(userId);
      loadAgents();
      toast.success(`${agent?.name || "Agent"} has been ${agent?.is_active ? "disabled" : "enabled"}.`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to update agent status.");
    }
  };

  const inputCls = (hasError) =>
    `w-full px-3 py-2.5 text-sm border rounded-lg outline-none bg-white ${hasError ? "border-red-300" : "border-gray-200 focus:border-gray-400"}`;

  return (
    <div className="layout">
      <Sidebar />
      <div className="main-content">
        <div className="page-header">
          <h1><MdSupportAgent size={22} className="text-gray-700" /> Manage Agents</h1>
        </div>

        <div className="grid grid-cols-[380px_1fr] gap-6 items-start">

          {/* Left: sticky create form */}
          <div className="card p-8 sticky top-8">
            <h3 className="text-lg font-bold text-gray-900 pb-4 mb-6 border-b border-gray-100">
              Create Agent
            </h3>

            <form onSubmit={handleCreate} noValidate>
              {[
                { key: "name",     label: "Name",     type: "text",     placeholder: "Full name" },
                { key: "email",    label: "Email",    type: "text",     placeholder: "agent@example.com" },
                { key: "password", label: "Password", type: "password", placeholder: "6–15 chars, uppercase, number, @" },
              ].map(({ key, label, type, placeholder }) => (
                <div key={key} className="form-group">
                  <label>{label}</label>
                  <input
                    type={type}
                    value={form[key]}
                    onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setErrors({ ...errors, [key]: "" }); }}
                    placeholder={placeholder}
                    className={inputCls(errors[key])}
                  />
                  {errors[key] && <p className="error-msg">{errors[key]}</p>}
                </div>
              ))}

              <div className="form-group">
                <label>Department</label>
                <select
                  value={form.department}
                  onChange={(e) => { setForm({ ...form, department: e.target.value }); setErrors({ ...errors, department: "" }); }}
                  className={inputCls(errors.department) + " cursor-pointer"}
                >
                  <option value="">Select department…</option>
                  {DEPARTMENTS.map((dept) => <option key={dept} value={dept}>{dept}</option>)}
                </select>
                {errors.department && <p className="error-msg">{errors.department}</p>}
              </div>

              <button className="btn btn-primary w-full justify-center py-2.5 mt-2" type="submit">
                <MdSupportAgent size={16} /> Create Agent
              </button>
            </form>
          </div>

          {/* Right: scrollable agents list */}
          <div className="card p-8 max-h-[calc(100vh-130px)] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900">All Agents</h3>
              <div className="flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-lg bg-white w-52">
                <MdSearch size={16} className="text-gray-400 shrink-0" />
                <input
                  placeholder="Search agents…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="flex-1 border-none outline-none text-sm bg-transparent text-gray-900"
                />
              </div>
            </div>

            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Department</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {agents.map((agent) => (
                  <tr key={agent.user_id}>
                    <td className="font-medium">{agent.name}</td>
                    <td className="text-gray-600">{agent.email}</td>
                    <td>
                      {agent.department
                        ? <span className="badge bg-blue-50 text-blue-700 border border-blue-200">{agent.department}</span>
                        : <span className="text-gray-400 text-sm">—</span>
                      }
                    </td>
                    <td>
                      <span className={`badge ${agent.is_active ? "badge-closed" : "badge-high"}`}>
                        {agent.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <button
                        className={`btn ${agent.is_active ? "btn-danger" : "btn-success"} py-1 px-3 text-xs gap-1`}
                        onClick={() => handleToggle(agent.user_id)}
                      >
                        {agent.is_active ? <MdToggleOff size={14} /> : <MdToggleOn size={14} />}
                        {agent.is_active ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))}
                {agents.length === 0 && (
                  <tr><td colSpan={5} className="text-center text-gray-500 py-12">No agents found.</td></tr>
                )}
              </tbody>
            </table>
          </div>

        </div>
      </div>
    </div>
  );
}
