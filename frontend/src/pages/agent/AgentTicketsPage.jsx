import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Sidebar from "../../components/common/Sidebar";
import {
  getAgentTickets, getAgentTicket, agentReply, reopenTicket,
} from "../../api/ticketApi";
import { useAuth } from "../../context/AuthContext";
import { toast } from "sonner";
import {
  MdList, MdSmartToy, MdSend, MdLock, MdSearch, MdFilterList, MdClear, MdRefresh,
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
      <div className="font-semibold text-sm mb-1 text-gray-900">
        {ticket.ticket_id} — {ticket.subject}
      </div>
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
  if (filters.search)   params.search   = filters.search;
  if (filters.status)   params.status   = filters.status;
  if (filters.priority) params.priority = filters.priority;
  if (filters.category) params.category = filters.category;
  return params;
}

export default function AgentTicketsPage() {
  const { ticketId } = useParams();
  const activeId     = ticketId ? parseInt(ticketId) : null;
  const navigate     = useNavigate();
  const { user }     = useAuth();

  const [tickets, setTickets]     = useState([]);
  const [ticket, setTicket]       = useState(null);
  const [filters, setFilters]     = useState({ status: "", priority: "", category: "", search: "" });
  const [reply, setReply]         = useState("");
  const [sending, setSending]     = useState(false);
  const [reopening, setReopening] = useState(false);
  const threadRef                 = useRef(null);

  useEffect(() => {
    const fetchTickets = () =>
      getAgentTickets(buildFilterParams(filters)).then((res) => setTickets(res.data));
    fetchTickets();
    const intervalId = setInterval(fetchTickets, 30_000);
    return () => clearInterval(intervalId);
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!activeId) { setTicket(null); return; }
    const fetchTicket = () =>
      getAgentTicket(activeId).then((res) => setTicket(res.data)).catch(() => setTicket(null));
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
      await agentReply(activeId, reply.trim());
      setReply("");
      const updatedTicket = await getAgentTicket(activeId);
      setTicket(updatedTicket.data);
      getAgentTickets(buildFilterParams(filters)).then((res) => setTickets(res.data));
    } catch {
      toast.error("Failed to send reply. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleReopen = async () => {
    setReopening(true);
    try {
      await reopenTicket(activeId);
      const updatedTicket = await getAgentTicket(activeId);
      setTicket(updatedTicket.data);
      getAgentTickets(buildFilterParams(filters)).then((res) => setTickets(res.data));
      toast.success("Ticket reopened.");
    } catch {
      toast.error("Failed to reopen ticket. Please try again.");
    } finally {
      setReopening(false);
    }
  };

  return (
    <div className="layout">
      <Sidebar />

      <div className="flex-1 p-8 flex flex-col overflow-hidden">

        <div className="page-header shrink-0">
          <h1><MdList size={22} className="text-gray-800" /> All Tickets</h1>
        </div>

        <div className="flex gap-6 flex-1 min-h-0">

          {/* Left panel: search, filters, ticket list */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm w-[320px] shrink-0 flex flex-col min-h-0 overflow-hidden">
            <div className="shrink-0 p-4 border-b border-gray-100 bg-white">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-1.5">
                  <MdFilterList size={17} className="text-gray-700" />
                  <span className="font-bold text-sm text-gray-900">Filters</span>
                </div>
                {(filters.search || filters.status || filters.priority || filters.category) && (
                  <button
                    onClick={() => setFilters({ status: "", priority: "", category: "", search: "" })}
                    className="flex items-center gap-1 bg-transparent border-none cursor-pointer text-xs text-red-500 px-1 py-0.5"
                  >
                    <MdClear size={13} /> Clear
                  </button>
                )}
              </div>

              {/* Search input */}
              <div className="mb-2.5">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Search</label>
                <div className="relative">
                  <MdSearch size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input
                    value={filters.search}
                    onChange={(e) => setFilter("search", e.target.value)}
                    placeholder="Subject or description…"
                    className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg outline-none bg-white"
                  />
                </div>
              </div>

              {/* Filter dropdowns */}
              {[
                { key: "status",   label: "Status",   opts: ["Open", "In Progress", "Closed"],  placeholder: "All Status" },
                { key: "priority", label: "Priority", opts: ["High", "Medium", "Low"],           placeholder: "All Priority" },
                { key: "category", label: "Category", opts: ["IT", "HR", "Facilities"],          placeholder: "All Category" },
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
                    {opts.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </div>
              ))}
            </div>

            {/* Scrollable ticket list */}
            <div className="flex-1 overflow-y-auto flex flex-col gap-2 p-3">
              {tickets.length === 0 && (
                <p className="info-msg text-center mt-4">No tickets found.</p>
              )}
              {tickets.map((t) => (
                <TicketListItem
                  key={t.ticket_id}
                  ticket={t}
                  isActive={t.ticket_id === activeId}
                  onClick={() => navigate(`/agent/tickets/${t.ticket_id}`)}
                />
              ))}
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
                {/* Ticket header */}
                <div className="px-6 py-5 shrink-0 border-b border-gray-100">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1 min-w-0">
                      <h2 className="text-lg font-semibold mb-1.5 text-gray-900">
                        {ticket.ticket_id} — {ticket.subject}
                      </h2>
                      <div className="flex gap-2 flex-wrap">
                        <Badge value={ticket.status} type="status" />
                        {ticket.priority && <Badge value={ticket.priority} type="priority" />}
                        {ticket.request_type && (
                          <span className="badge bg-gray-100 text-gray-700 border border-gray-200">
                            {ticket.request_type}
                          </span>
                        )}
                      </div>
                    </div>
                    {ticket.status === "Closed" && (
                      <button className="btn btn-outline ml-3 shrink-0" onClick={handleReopen} disabled={reopening}>
                        <MdRefresh size={15} /> {reopening ? "Reopening…" : "Reopen Ticket"}
                      </button>
                    )}
                  </div>

                  {/* Meta row */}
                  <div className="flex flex-wrap gap-3 text-xs text-gray-600 mt-2">
                    {ticket.customer_name && (
                      <span>Customer: <strong className="text-gray-900">{ticket.customer_name}</strong></span>
                    )}
                    {ticket.assigned_agent_name && (
                      <span>Assigned to: <strong className="text-gray-800">{ticket.assigned_agent_name}</strong></span>
                    )}
                    {!ticket.assigned_agent_id && (
                      <span className="text-amber-600">Unassigned</span>
                    )}
                    <span>Opened: <strong className="text-gray-900">{formatIST(ticket.created_at)}</strong></span>
                    {ticket.closed_at && (
                      <span>Closed: <strong className="text-gray-900">{formatIST(ticket.closed_at)}</strong></span>
                    )}
                  </div>

                  {/* AI Document Summary */}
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
                  {ticket.status !== "Closed" ? (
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
                  ) : (
                    <div className="flex items-center gap-1.5 text-gray-500 text-xs">
                      <MdLock size={14} /> This ticket is closed.
                    </div>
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
