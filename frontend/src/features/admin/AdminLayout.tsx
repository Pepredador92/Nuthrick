import { AiCreditNotice } from './AiCreditNotice';
import { BrandMark } from '@/src/components/ui/Brand';
import {
  ArrowLeft,
  TicketPercent,
  CreditCard,
  ReceiptText,
  Settings,
  Coins,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Users,
  Layers,
  ClipboardCheck,
  Activity,
  Headphones,
  MessagesSquare,
  GraduationCap,
  Megaphone,
  FlaskConical,
} from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "@/src/features/auth/AuthProvider";
import "./admin.css";
import { ProspectUnread } from '@/src/features/prospects/ProspectUnread';
import { SupportProvider, SupportUnread } from '@/src/features/support/SupportProvider';
import { ThemeSwitcher } from '@/src/features/theme/ThemeSwitcher';
const nav = [
  ["", "Inicio", LayoutDashboard],
  ["simulator", "Simulador de usuario", FlaskConical],
  ["professionals", "Profesionales", Users],
  ["support", "Atención a nutriólogos", Headphones],
  ["prospects", "Atención a prospectos", MessagesSquare],
  ["training", "Capacitación", GraduationCap],
  ["announcements", "Anuncios y avisos", Megaphone],
  ["plans", "Planes", Layers],
  ["access", "Accesos", KeyRound],
  ["credits", "IA y créditos", Coins],
  ["promotions", "Promociones", TicketPercent],
  ["subscriptions", "Suscripciones", CreditCard],
  ["payments", "Pagos", ReceiptText],
  ["billing", "Cobros · Test", Settings],
  ["readiness", "PRE-LIVE", ClipboardCheck],
  ["operations", "Operaciones", Activity],
] as const;
export function AdminLayout() {
  const { signOut } = useAuth();
  return (
    <SupportProvider admin><div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin">
          <BrandMark size={38} />
          <span>
            Nuthrick<small>ADMINISTRACIÓN</small>
          </span>
        </Link>
        <nav aria-label="Administración">
          {nav.map(([path, label, Icon]) => (
            <NavLink
              key={path}
              end={path === ""}
              to={`/admin${path ? `/${path}` : ""}`}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon size={18} />
              {label}
              {path==='support'&&<SupportUnread/>}
              {path==='prospects'&&<ProspectUnread/>}
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <Link to="/app">
            <ArrowLeft size={17} />
            Espacio profesional
          </Link>
          <button onClick={() => void signOut()}>
            <LogOut size={17} />
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <div className="admin-workspace">
          <div className="admin-topline">
            <span>CONTROL DE NUTHRICK</span>
            <span className="admin-topline-actions"><AiCreditNotice /><span><span className="admin-dot" /> Administración privada</span><ThemeSwitcher compact /></span>
          </div>
          <Outlet />
        </div>
      </main>
    </div></SupportProvider>
  );
}
