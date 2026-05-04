import api from "./axiosInstance";

// ── Dashboard ─────────────────────────────────────
export const getAdminDashboard = () => api.get("/dashboard/admin");
export const getAuditLogs      = () => api.get("/admin/audit-logs");

// ── Users ─────────────────────────────────────────
export const getUsers = (search) =>
  api.get("/admin/users", { params: search ? { search } : {} });

export const toggleUser = (userId) =>
  api.put(`/admin/users/${userId}/toggle`);

// ── Agents ────────────────────────────────────────
export const getAgents = (search) =>
  api.get("/admin/agents", { params: search ? { search } : {} });

export const createAgent = (name, email, password, department) =>
  api.post("/admin/agents", { name, email, password, department: department || null });

export const updateAgentDepartment = (agentId, department) =>
  api.put(`/admin/agents/${agentId}/department`, { department: department || null });

// ── FAQs ──────────────────────────────────────────
export const getFaqs = () => api.get("/admin/faqs");

export const createFaq = (question, answer) =>
  api.post("/admin/faqs", { question, answer });

export const updateFaq = (faqId, question, answer) =>
  api.put(`/admin/faqs/${faqId}`, { question, answer });

export const toggleFaq = (faqId) =>
  api.put(`/admin/faqs/${faqId}/toggle`);

// ── Knowledge Base ────────────────────────────────
export const getKbDocs = () => api.get("/admin/kb");

export const uploadKbDoc = (formData) =>
  api.post("/admin/kb", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const toggleKbDoc = (kbId) =>
  api.put(`/admin/kb/${kbId}/toggle`);
