import { useEffect, useState } from "react";
import Sidebar from "../../components/common/Sidebar";
import { getAdminDashboard, getAuditLogs } from "../../api/adminApi";
import { MdDashboard, MdPeople, MdSupportAgent, MdMenuBook, MdQuestionAnswer, MdHistory } from "react-icons/md";

const ROLE_BADGE_CLS = {
  admin:    "bg-amber-50 text-amber-800 border border-amber-200",
  agent:    "bg-violet-50 text-violet-700 border border-violet-200",
  customer: "bg-gray-100 text-gray-700 border border-gray-200",
};

function formatIST(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    getAdminDashboard().then((res) => setData(res.data));
    getAuditLogs().then((res) => setLogs(res.data));
  }, []);

  if (!data) return (
    <div className="layout">
      <Sidebar />
      <div className="main-content flex items-center justify-center">
        <p className="text-gray-500">Loading…</p>
      </div>
    </div>
  );

  return (
    <div className="layout">
      <Sidebar />
      <div className="main-content">

        <div className="text-center py-6 px-8 mb-7 bg-white border border-gray-100 rounded-xl">
          <p className="text-xs font-semibold tracking-widest uppercase text-gray-600 mb-1">Admin Portal</p>
          <h2 className="text-2xl font-bold text-gray-900">Welcome back, {data.admin_name || "Admin"}</h2>
        </div>

        <div className="page-header">
          <h1><MdDashboard size={22} className="text-gray-800" /> Admin Overview</h1>
        </div>

        <div className="stat-grid">
          {[
            { Icon: MdPeople,        value: data.total_users,  label: "Customers",     colorCls: "text-emerald-900" },
            { Icon: MdSupportAgent,  value: data.total_agents, label: "Agents",        colorCls: "text-blue-600"   },
            { Icon: MdQuestionAnswer,value: data.faq_count,    label: "FAQs",          colorCls: "text-amber-500"  },
            { Icon: MdMenuBook,      value: data.kb_count,     label: "KB Documents",  colorCls: "text-green-600"  },
          ].map(({ Icon, value, label, colorCls }) => (
            <div key={label} className="stat-card">
              <Icon size={20} className={`${colorCls} mb-1 mx-auto`} />
              <div className={`value ${colorCls}`}>{value}</div>
              <div className="label">{label}</div>
            </div>
          ))}
        </div>

        <div className="card p-7 mt-7">
          <h3 className="flex items-center gap-2 mb-5 text-gray-900 text-lg font-bold pb-4 border-b border-gray-100">
            <MdHistory size={20} className="text-gray-800" /> Recent Login Activity
          </h3>

          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Action</th><th>Logged In At</th></tr>
            </thead>
            <tbody>
              {logs.slice(0, 5).map((log) => (
                <tr key={log.log_id}>
                  <td className="font-medium">{log.name}</td>
                  <td className="text-gray-600">{log.email}</td>
                  <td>
                    <span className={`badge ${ROLE_BADGE_CLS[log.role] || ROLE_BADGE_CLS.customer}`}>
                      {log.role}
                    </span>
                  </td>
                  <td>
                    <span className="badge badge-closed capitalize">{log.action}</span>
                  </td>
                  <td className="text-xs text-gray-600">{formatIST(log.logged_at)}</td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-gray-500 py-12">
                    No login activity recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
}
