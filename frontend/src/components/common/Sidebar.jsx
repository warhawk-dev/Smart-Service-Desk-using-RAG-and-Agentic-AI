import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  MdDashboard, MdConfirmationNumber, MdAddCircleOutline, MdPeople,
  MdSupportAgent, MdMenuBook, MdQuestionAnswer, MdLogout, MdList, MdAccountCircle,
} from "react-icons/md";

const navLinks = {
  customer: [
    { to: "/dashboard/customer",   label: "Dashboard",   Icon: MdDashboard },
    { to: "/customer/tickets",     label: "My Tickets",  Icon: MdConfirmationNumber },
    { to: "/customer/tickets/new", label: "New Ticket",  Icon: MdAddCircleOutline },
    { to: "/profile",              label: "My Profile",  Icon: MdAccountCircle },
  ],
  agent: [
    { to: "/dashboard/agent", label: "Dashboard",   Icon: MdDashboard },
    { to: "/agent/tickets",   label: "All Tickets", Icon: MdList },
    { to: "/profile",         label: "My Profile",  Icon: MdAccountCircle },
  ],
  admin: [
    { to: "/dashboard/admin", label: "Dashboard",      Icon: MdDashboard },
    { to: "/admin/users",     label: "Manage Users",   Icon: MdPeople },
    { to: "/admin/agents",    label: "Manage Agents",  Icon: MdSupportAgent },
    { to: "/admin/kb",        label: "Knowledge Base", Icon: MdMenuBook },
    { to: "/admin/faqs",      label: "FAQs",           Icon: MdQuestionAnswer },
    { to: "/profile",         label: "My Profile",     Icon: MdAccountCircle },
  ],
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = navLinks[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <aside className="w-60 bg-emerald-900 text-white/70 flex flex-col px-4 py-6 gap-1 shrink-0">
      <div className="text-base font-bold text-white px-3 pb-5 mb-2 border-b border-white/10">
        Smart Service Desk
      </div>
      <div className="text-xs text-white/45 px-3 pb-3">
        {user?.name} · <span className="capitalize">{user?.role}</span>
      </div>
      {links.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm no-underline transition-colors ${
              isActive
                ? "bg-emerald-800 text-white"
                : "text-white/65 hover:bg-emerald-800 hover:text-white"
            }`
          }
        >
          <Icon size={16} />
          {label}
        </NavLink>
      ))}
      <button
        className="mt-auto bg-transparent border border-white/20 text-white/50 px-3 py-2 rounded-lg cursor-pointer text-sm flex items-center gap-2 transition-colors hover:bg-emerald-800 hover:text-white hover:border-transparent"
        onClick={handleLogout}
      >
        <MdLogout size={16} />
        Logout
      </button>
    </aside>
  );
}
