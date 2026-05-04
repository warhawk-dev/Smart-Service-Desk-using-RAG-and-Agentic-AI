import api from "./axiosInstance";

// ── Customer ──────────────────────────────────────
export const getMyTickets = (filters = {}) =>
  api.get("/customer/tickets", { params: filters });

export const getTicket = (ticketId) =>
  api.get(`/customer/tickets/${ticketId}`);

export const createTicket = (formData) =>
  api.post("/customer/tickets", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const replyToTicket = (ticketId, message) => {
  const form = new FormData();
  form.append("message", message);
  return api.post(`/customer/tickets/${ticketId}/reply`, form);
};

// ── Agent ─────────────────────────────────────────
export const getAgentTickets = (filters = {}) =>
  api.get("/agent/tickets", { params: filters });

export const getAgentTicket = (ticketId) =>
  api.get(`/agent/tickets/${ticketId}`);

export const agentReply = (ticketId, message) => {
  const form = new FormData();
  form.append("message", message);
  return api.post(`/agent/tickets/${ticketId}/reply`, form);
};

export const reopenTicket = (ticketId) =>
  api.post(`/agent/tickets/${ticketId}/reopen`);

export const getRecentAgentMessages = () =>
  api.get("/agent/messages/recent");

// ── Customer (messages) ───────────────────────────
export const getRecentCustomerMessages = () =>
  api.get("/customer/messages/recent");
