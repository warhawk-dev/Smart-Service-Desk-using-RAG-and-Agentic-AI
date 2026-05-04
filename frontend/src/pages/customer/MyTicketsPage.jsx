import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link, useLocation } from "react-router-dom";
import Sidebar from "../../components/common/Sidebar";
import { getMyTickets, getTicket, replyToTicket } from "../../api/ticketApi";
import { useAuth } from "../../context/AuthContext";
import { toast } from "sonner";
import {
  MdConfirmationNumber, MdAddCircleOutline, MdSmartToy,
  MdSend, MdRefresh, MdWarning, MdFilterList, MdClear,
} from "react-icons/md";

function formatIST(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });
}

function Badge({ value, type }) {
  const statusCls   = { Open: "badge-open", "In Progress": "badge-progress", Closed: "badge-closed" };
  const priorityCls = { High: "badge-high", Medium: "badge-medium", Low: "badge-low" };
  const cls = type === "status" ? statusCls[value] : priorityCls[value];
  return <span className={`badge ${cls || ""}`}>{value}</span>;
}

function TicketListItem({ ticket, isActive, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`p-3 rounded-xl cursor-pointer border transition-colors ${
        isActive ? "bg-gray-100 border-gray-300" : "bg-white border-gray-100 hover:bg-gray-50"
      }`}
    >
      <div className="font-semibold text-sm mb-1 text-gray-900">{ticket.subject}</div>
      <div className="flex gap-1.5 flex-wrap items-center">
        <Badge value={ticket.status} type="status" />
        {ticket.priority && <Badge value={ticket.priority} type="priority" />}
        {ticket.request_type && (
          <span className="badge bg-gray-100 text-gray-700 border border-gray-200">
            {ticket.request_type}
          </span>
        )}
      </div>
    </div>
  );
}

function buildFilterParams(filters) {
  const params = {};
  if (filters.status)   params.status   = filters.status;
  if (filters.priority) params.priority = filters.priority;
  if (filters.category) params.category = filters.category;
  return params;
}

export default function MyTicketsPage() {
  const { ticketId } = useParams();
  const activeId     = ticketId ? parseInt(ticketId) : null;
  const { user }     = useAuth();
  const navigate     = useNavigate();
  const location     = useLocation();
  const noAgentState = location.state?.noAgent ? location.state : null;

  const [tickets, setTickets] = useState([]);
  const [ticket, setTicket]   = useState(null);
  const [filters, setFilters] = useState({ status: "", priority: "", category: "" });
  const [reply, setReply]     = useState("");
  const [sending, setSending] = useState(false);
  const threadRef             = useRef(null);

  useEffect(() => {
    const params = buildFilterParams(filters);
    const fetchTickets = () => getMyTickets(params).then((res) => setTickets(res.data));
    fetchTickets();
    const intervalId = setInterval(fetchTickets, 30_000);
    return () => clearInterval(intervalId);
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!activeId) { setTicket(null); return; }
    const fetchTicket = () =>
      getTicket(activeId).then((res) => setTicket(res.data)).catch(() => setTicket(null));
    fetchTicket();
    const intervalId = setInterval(fetchTicket, 30_000);
    return () => clearInterval(intervalId);
  }, [activeId]);

  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [ticket?.messages]);

  const setFilter = (key, val) => setFilters((prev) => ({ ...prev, [key]: val }));

  const handleReply = async (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    try {
      const res = await replyToTicket(activeId, reply.trim());
      setReply("");
      const updatedTicket = await getTicket(activeId);
      setTicket(updatedTicket.data);
      getMyTickets(buildFilterParams(filters)).then((res) => setTickets(res.data));
      if (res.data.auto_closed) {
        toast.success("Your ticket has been automatically closed. Thank you for your feedback!");
      } else {
        toast.success("Reply sent successfully.");
      }
    } catch {
      toast.error("Failed to send reply. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="layout">
      <Sidebar />

      <div className="flex-1 p-8 flex flex-col overflow-hidden">

        <div className="page-header shrink-0">
          <h1><MdConfirmationNumber size={22} className="text-gray-800" /> My Tickets</h1>
          <Link to="/customer/tickets/new" className="btn btn-primary">
            <MdAddCircleOutline size={16} /> New Ticket
          </Link>
        </div>

        <div className="flex gap-6 flex-1 min-h-0">

          {/* Left panel: filters + ticket list */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm w-[300px] shrink-0 flex flex-col min-h-0 overflow-hidden">
            <div className="shrink-0 p-4 border-b border-gray-100 bg-white">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-1.5">
                  <MdFilterList size={17} className="text-gray-700" />
                  <span className="font-bold text-sm text-gray-900">Filters</span>
                </div>
                {(filters.status || filters.priority || filters.category) && (
                  <button
                    onClick={() => setFilters({ status: "", priority: "", category: "" })}
                    className="flex items-center gap-1 bg-transparent border-none cursor-pointer text-xs text-red-500 px-1 py-0.5"
                  >
                    <MdClear size={13} /> Clear
                  </button>
                )}
              </div>

              {[
                { key: "status",   label: "Status",   opts: ["Open", "In Progress", "Closed"], placeholder: "All Status" },
                { key: "priority", label: "Priority", opts: ["High", "Medium", "Low"],          placeholder: "All Priority" },
                { key: "category", label: "Category", opts: ["IT", "HR", "Facilities"],         placeholder: "All Category" },
              ].map(({ key, label, opts, placeholder }) => (
                <div key={key} className="mb-2.5">
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">{label}</label>
                  <select
                    value={filters[key]}
                    onChange={(e) => setFilter(key, e.target.value)}
                    className={`w-full px-3 py-2 text-sm rounded-lg outline-none cursor-pointer bg-white border ${
                      filters[key] ? "border-gray-700 text-gray-900 font-semibold" : "border-gray-200 text-gray-900"
                    }`}
                  >
                    <option value="">{placeholder}</option>
                    {opts.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto flex flex-col gap-2 p-3">
              {tickets.length === 0 ? (
                <p className="info-msg text-center mt-4">No tickets found.</p>
              ) : (
                tickets.map((t) => (
                  <TicketListItem
                    key={t.ticket_id}
                    ticket={t}
                    isActive={t.ticket_id === activeId}
                    onClick={() => navigate(`/customer/tickets/${t.ticket_id}`)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Right panel: ticket detail */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex-1 flex flex-col overflow-hidden min-h-0">
            {!ticket ? (
              <div className="flex-1 flex items-center justify-center">
                <p className="info-msg">Select a ticket to view details.</p>
              </div>
            ) : (
              <>
                {noAgentState && ticket.ticket_id === activeId && !ticket.assigned_agent_id && (
                  <div className="flex items-start gap-2.5 bg-amber-50 border-b border-amber-200 px-6 py-3 shrink-0">
                    <MdWarning size={17} className="text-amber-500 mt-0.5 shrink-0" />
                    <span className="text-xs text-amber-700 leading-snug">
                      No active agent is currently available{noAgentState.dept}.
                      Your ticket is open and will be assigned as soon as an agent becomes available.
                    </span>
                  </div>
                )}

                {/* Ticket header */}
                <div className="px-6 py-5 shrink-0 border-b border-gray-100">
                  <h2 className="text-lg font-semibold mb-1.5 text-gray-900">{ticket.subject}</h2>
                  <div className="flex gap-2 flex-wrap mb-2">
                    <Badge value={ticket.status} type="status" />
                    {ticket.priority && <Badge value={ticket.priority} type="priority" />}
                    {ticket.request_type && (
                      <span className="badge bg-gray-100 text-gray-700 border border-gray-200">
                        {ticket.request_type}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-gray-600">
                    <span>Opened: <strong className="text-gray-900">{formatIST(ticket.created_at)}</strong></span>
                    {ticket.closed_at && (
                      <span>Closed: <strong className="text-gray-900">{formatIST(ticket.closed_at)}</strong></span>
                    )}
                    {ticket.assigned_agent_name && (
                      <span>Agent: <strong className="text-gray-800">{ticket.assigned_agent_name}</strong></span>
                    )}
                  </div>
                  {ticket.ai_doc_summary && (
                    <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-2.5 mt-3">
                      <div className="flex items-center gap-1.5 mb-1">
                        <MdSmartToy size={15} className="text-green-600" />
                        <strong className="text-xs text-green-700">AI Document Summary</strong>
                      </div>
                      <p className="text-xs text-green-800 leading-relaxed m-0">{ticket.ai_doc_summary}</p>
                    </div>
                  )}
                </div>

                {/* Message thread */}
                <div className="message-thread px-6 py-4" ref={threadRef}>
                  {ticket.messages.map((message) => (
                    <div key={message.message_id} className={`message-bubble ${message.sender_id === user.user_id ? "mine" : "other"}`}>
                      {message.message}
                      <div className="meta">{formatIST(message.created_at)}</div>
                    </div>
                  ))}
                </div>

                {/* Reply bar */}
                <div className="px-6 py-3 shrink-0 border-t border-gray-100">
                  {ticket.status === "Closed" ? (
                    <div className="flex items-center gap-1.5 text-gray-500 text-xs">
                      <MdRefresh size={14} /> This ticket is closed. Contact support to reopen it.
                    </div>
                  ) : (
                    <form onSubmit={handleReply} className="flex gap-2">
                      <input
                        value={reply}
                        onChange={(e) => setReply(e.target.value)}
                        placeholder="Write a reply…"
                        className="flex-1 px-3 py-2 border border-gray-200 rounded-lg outline-none text-sm focus:border-gray-400"
                      />
                      <button className="btn btn-primary" disabled={sending}>
                        <MdSend size={15} /> {sending ? "…" : "Send"}
                      </button>
                    </form>
                  )}
                </div>
              </>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
