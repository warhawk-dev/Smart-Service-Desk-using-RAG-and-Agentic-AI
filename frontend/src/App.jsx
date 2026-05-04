import { Routes, Route, Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/common/ProtectedRoute";

// Public
import HomePage from "./pages/HomePage";

// Auth
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";

// Customer
import CustomerDashboard from "./pages/customer/CustomerDashboard";
import CreateTicketPage from "./pages/customer/CreateTicketPage";
import MyTicketsPage from "./pages/customer/MyTicketsPage";

// Agent
import AgentDashboard from "./pages/agent/AgentDashboard";
import AgentTicketsPage from "./pages/agent/AgentTicketsPage";

// Admin
import AdminDashboard from "./pages/admin/AdminDashboard";
import ManageUsersPage from "./pages/admin/ManageUsersPage";
import ManageAgentsPage from "./pages/admin/ManageAgentsPage";
import KnowledgeBasePage from "./pages/admin/KnowledgeBasePage";
import FAQsPage from "./pages/admin/FAQsPage";

// Profile (all roles)
import ProfilePage from "./pages/ProfilePage";

// Login redirects to dashboard if already authenticated, but defers to LoginPage when ?next= is present
function LoginGuard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get("next");

  if (user && !nextPath) {
    const dest = { customer: "/dashboard/customer", agent: "/dashboard/agent", admin: "/dashboard/admin" };
    return <Navigate to={dest[user.role] || "/"} replace />;
  }
  return <LoginPage />;
}

export default function App() {
  return (
    <Routes>
      {/* Public — always visible */}
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginGuard />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Customer */}
      <Route path="/dashboard/customer" element={<ProtectedRoute role="customer"><CustomerDashboard /></ProtectedRoute>} />
      <Route path="/customer/tickets/new" element={<ProtectedRoute role="customer"><CreateTicketPage /></ProtectedRoute>} />
      <Route path="/customer/tickets" element={<ProtectedRoute role="customer"><MyTicketsPage /></ProtectedRoute>} />
      <Route path="/customer/tickets/:ticketId" element={<ProtectedRoute role="customer"><MyTicketsPage /></ProtectedRoute>} />

      {/* Agent */}
      <Route path="/dashboard/agent" element={<ProtectedRoute role="agent"><AgentDashboard /></ProtectedRoute>} />
      <Route path="/agent/tickets" element={<ProtectedRoute role="agent"><AgentTicketsPage /></ProtectedRoute>} />
      <Route path="/agent/tickets/:ticketId" element={<ProtectedRoute role="agent"><AgentTicketsPage /></ProtectedRoute>} />

      {/* Admin */}
      <Route path="/dashboard/admin" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/users" element={<ProtectedRoute role="admin"><ManageUsersPage /></ProtectedRoute>} />
      <Route path="/admin/agents" element={<ProtectedRoute role="admin"><ManageAgentsPage /></ProtectedRoute>} />
      <Route path="/admin/kb" element={<ProtectedRoute role="admin"><KnowledgeBasePage /></ProtectedRoute>} />
      <Route path="/admin/faqs" element={<ProtectedRoute role="admin"><FAQsPage /></ProtectedRoute>} />

      {/* Profile — any authenticated user */}
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
