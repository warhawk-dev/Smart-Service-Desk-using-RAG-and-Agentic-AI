import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Sidebar from "../../components/common/Sidebar";
import api from "../../api/axiosInstance";
import { getRecentCustomerMessages } from "../../api/ticketApi";
import {
  MdDashboard, MdConfirmationNumber, MdFiberNew, MdHourglassEmpty,
  MdCheckCircle, MdAddCircleOutline, MdMessage, MdInbox,
} from "react-icons/md";

const TABS = ["Overview", "Recent Messages"];

function Badge({ value, type }) {
  const statusCls   = { Open: "badge-open", "In Progress": "badge-progress", Closed: "badge-closed" };
  const priorityCls = { High: "badge-high", Medium: "badge-medium", Low: "badge-low" };
  const cls = type === "status" ? statusCls[value] : priorityCls[value];
  return <span className={`badge ${cls || ""}`}>{value}</span>;
}

function formatIST(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });
}

export default function CustomerDashboard() {
  const [data, setData]         = useState(null);
  const [messages, setMessages] = useState([]);
  const [tab, setTab]           = useState("Overview");
  const navigate                = useNavigate();

  useEffect(() => {
    api.get("/dashboard/customer").then((res) => setData(res.data));
    getRecentCustomerMessages().then((res) => setMessages(res.data));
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
          <p className="text-xs font-semibold tracking-widest uppercase text-gray-600 mb-1">Customer Portal</p>
          <h2 className="text-2xl font-bold text-gray-900">Welcome back, {data.customer_name}</h2>
        </div>

        <div className="page-header">
          <h1><MdDashboard size={22} className="text-gray-800" /> My Overview</h1>
          <Link to="/customer/tickets/new" className="btn btn-primary">
            <MdAddCircleOutline size={16} /> New Ticket
          </Link>
        </div>

        <div className="stat-grid">
          {[
            { Icon: MdConfirmationNumber, value: data.stats.total,       label: "Total Tickets", colorCls: "text-emerald-900" },
            { Icon: MdFiberNew,           value: data.stats.open,        label: "Open",          colorCls: "text-blue-600"   },
            { Icon: MdHourglassEmpty,     value: data.stats.in_progress, label: "In Progress",   colorCls: "text-amber-500"  },
            { Icon: MdCheckCircle,        value: data.stats.closed,      label: "Closed",        colorCls: "text-green-600"  },
          ].map(({ Icon, value, label, colorCls }) => (
            <div key={label} className="stat-card">
              <Icon size={20} className={`${colorCls} mb-1 mx-auto`} />
              <div className={`value ${colorCls}`}>{value}</div>
              <div className="label">{label}</div>
            </div>
          ))}
        </div>

        {/* Tab bar */}
        <div className="flex border-b border-gray-100 mb-6">
          {TABS.map((tabName) => (
            <button
              key={tabName}
              onClick={() => setTab(tabName)}
              className={`px-6 py-2.5 border-b-2 text-sm cursor-pointer bg-transparent transition-colors ${
                tab === tabName
                  ? "border-gray-800 text-gray-900 font-bold"
                  : "border-transparent text-gray-500 font-medium hover:text-gray-900"
              }`}
            >
              {tabName === "Recent Messages" && messages.length > 0
                ? `${tabName} (${messages.length})`
                : tabName}
            </button>
          ))}
        </div>

        {/* Overview tab */}
        {tab === "Overview" && (
          <div className="card p-7">
            <h3 className="flex items-center gap-2 mb-5 text-gray-900 text-lg font-bold pb-4 border-b border-gray-100">
              <MdConfirmationNumber size={20} className="text-gray-800" /> Recent Tickets
            </h3>

            {data.recent_tickets.length === 0 ? (
              <p className="info-msg">
                No tickets yet.{" "}
                <Link to="/customer/tickets/new" className="text-gray-800 font-semibold">Create one</Link>.
              </p>
            ) : (
              <>
                <table>
                  <thead>
                    <tr><th>Subject</th><th>Status</th><th>Priority</th><th>Category</th><th>Created</th></tr>
                  </thead>
                  <tbody>
                    {data.recent_tickets.map((ticket) => (
                      <tr
                        key={ticket.ticket_id}
                        className="cursor-pointer"
                        onClick={() => navigate(`/customer/tickets/${ticket.ticket_id}`)}
                      >
                        <td className="font-medium">{ticket.subject}</td>
                        <td><Badge value={ticket.status} type="status" /></td>
                        <td>{ticket.priority ? <Badge value={ticket.priority} type="priority" /> : "—"}</td>
                        <td>
                          {ticket.request_type
                            ? <span className="badge bg-gray-100 text-gray-700 border border-gray-200">{ticket.request_type}</span>
                            : "—"}
                        </td>
                        <td className="text-xs text-gray-600">{formatIST(ticket.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-5 text-right">
                  <Link to="/customer/tickets" className="btn btn-outline text-xs">
                    View all tickets →
                  </Link>
                </div>
              </>
            )}
          </div>
        )}

        {/* Recent Messages tab */}
        {tab === "Recent Messages" && (
          <div className="card p-7">
            <h3 className="flex items-center gap-2 mb-5 text-gray-900 text-lg font-bold pb-4 border-b border-gray-100">
              <MdInbox size={20} className="text-gray-800" /> Recent Messages from Agents
            </h3>
            <table>
              <thead>
                <tr><th>Ticket</th><th>Agent</th><th>Message</th><th>Received</th></tr>
              </thead>
              <tbody>
                {messages.map((message) => (
                  <tr
                    key={message.message_id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/customer/tickets/${message.ticket_id}`)}
                  >
                    <td>
                      <span className="font-semibold text-gray-800 text-sm">{message.ticket_id}</span>
                      <div className="text-xs text-gray-500 mt-0.5">{message.ticket_subject}</div>
                    </td>
                    <td className="font-medium whitespace-nowrap">{message.sender_name}</td>
                    <td className="text-gray-600 text-sm max-w-[340px]">{message.preview}</td>
                    <td className="text-xs text-gray-600 whitespace-nowrap">{formatIST(message.created_at)}</td>
                  </tr>
                ))}
                {messages.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center py-12">
                      <MdMessage size={32} className="text-gray-200 mx-auto mb-2" />
                      <p className="text-gray-500 m-0">No messages from agents yet.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

      </div>
    </div>
  );
}
