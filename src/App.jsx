import { useState, useEffect, createContext, useContext } from "react";
import Login from "./Login";
import Dashboard from "./Dashboard";
import Sales from "./Sales";
import Purchases from "./Purchases";
import Inventory from "./Inventory";
import Contacts from "./Contacts";
import Treasury from "./Treasury";
import Reports from "./Reports";
import Settings from "./Settings";
import "./index.css";

// ── API ──────────────────────────────────────────────────────────────────────
export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem("engaz_token");
  const res = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    body: options.body ? (typeof options.body === "string" ? options.body : JSON.stringify(options.body)) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "خطأ في الخادم" }));
    throw new Error(err.error || "خطأ");
  }
  return res.json();
}

// ── Context ──────────────────────────────────────────────────────────────────
export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// ── Sidebar items ─────────────────────────────────────────────────────────────
const NAV = [
  { id: "dashboard",  label: "لوحة القيادة",       icon: "fa-gauge-high" },
  { id: "sales",      label: "المبيعات",            icon: "fa-file-invoice-dollar" },
  { id: "purchases",  label: "المشتريات",           icon: "fa-cart-shopping" },
  { id: "inventory",  label: "المخزون",             icon: "fa-boxes-stacked" },
  { id: "contacts",   label: "العملاء والموردون",   icon: "fa-users" },
  { id: "treasury",   label: "الخزينة",             icon: "fa-vault" },
  { id: "reports",    label: "التقارير",            icon: "fa-chart-bar" },
  { id: "settings",   label: "الإعدادات",           icon: "fa-gear" },
];

// ── Sidebar ───────────────────────────────────────────────────────────────────
function Sidebar({ page, setPage, company, user, onLogout }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        {company?.logo
          ? <img src={company.logo} alt="logo" className="company-logo" />
          : <div className="logo-text">إنجاز<span>ERP</span></div>}
        <p className="company-name">{company?.name || "النظام"}</p>
      </div>

      <nav className="sidebar-nav">
        {NAV.map(n => (
          <button
            key={n.id}
            className={`nav-btn${page === n.id ? " active" : ""}`}
            onClick={() => setPage(n.id)}
          >
            <i className={`fas ${n.icon}`}></i>
            <span>{n.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="user-info">
          <i className="fas fa-circle-user"></i>
          <div>
            <p className="user-name">{user?.username}</p>
            <p className="user-role">{user?.job_title || (user?.role === "admin" ? "مدير النظام" : "مستخدم")}</p>
          </div>
        </div>
        <button className="logout-btn" onClick={onLogout}>
          <i className="fas fa-right-from-bracket"></i>
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </aside>
  );
}

// ── Page titles ───────────────────────────────────────────────────────────────
const PAGE_TITLES = {
  dashboard: "لوحة القيادة",
  sales: "المبيعات",
  purchases: "المشتريات",
  inventory: "المخزون",
  contacts: "العملاء والموردون",
  treasury: "الخزينة",
  reports: "التقارير",
  settings: "الإعدادات",
};

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [auth, setAuth] = useState(null);  // { token, user, company }
  const [page, setPage] = useState("dashboard");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("engaz_token");
    const user = localStorage.getItem("engaz_user");
    const company = localStorage.getItem("engaz_company");
    if (token && user && company) {
      setAuth({ token, user: JSON.parse(user), company: JSON.parse(company) });
    }
    setLoading(false);
  }, []);

  const login = (data) => {
    localStorage.setItem("engaz_token", data.token);
    localStorage.setItem("engaz_user", JSON.stringify(data.user));
    localStorage.setItem("engaz_company", JSON.stringify(data.company));
    setAuth(data);
  };

  const logout = () => {
    localStorage.clear();
    setAuth(null);
  };

  if (loading) return <div className="splash"><div className="spinner"></div></div>;
  if (!auth) return <Login onLogin={login} />;

  const renderPage = () => {
    switch (page) {
      case "dashboard":  return <Dashboard />;
      case "sales":      return <Sales />;
      case "purchases":  return <Purchases />;
      case "inventory":  return <Inventory />;
      case "contacts":   return <Contacts />;
      case "treasury":   return <Treasury />;
      case "reports":    return <Reports />;
      case "settings":   return <Settings />;
      default:           return <Dashboard />;
    }
  };

  return (
    <AuthContext.Provider value={{ ...auth, logout, login }}>
      <div className="app-layout">
        <Sidebar
          page={page}
          setPage={setPage}
          company={auth.company}
          user={auth.user}
          onLogout={logout}
        />
        <div className="main-area">
          <header className="top-bar">
            <h1 className="page-title">{PAGE_TITLES[page]}</h1>
            <div className="top-bar-right">
              <span className="company-badge">
                <i className="fas fa-building"></i> {auth.company?.name}
              </span>
              <span className="currency-badge">{auth.company?.currency || "ج.م"}</span>
            </div>
          </header>
          <main className="content-area">
            {renderPage()}
          </main>
        </div>
      </div>
    </AuthContext.Provider>
  );
}
