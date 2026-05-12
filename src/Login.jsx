import { useState } from "react";
import { apiFetch } from "./App";

export default function Login({ onLogin }) {
  // بيانات الدخول الافتراضية اللي طلبتها (تقدر تغيرها من هنا)
  const [form, setForm] = useState({ 
    code: "0000", // الكود هيفضل مخفي وشغال في الخلفية
    username: "admin", 
    password: "1234" 
  });
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(""); 
    setLoading(true);
    try {
      const data = await apiFetch("/login", { method: "POST", body: form });
      onLogin(data);
    } catch (err) {
      setError("بيانات الدخول غير صحيحة، تأكد من اليوزرنيم والباسورد.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-bg-circles">
        <span></span><span></span><span></span>
      </div>

      <div className="login-box">
        <div className="login-logo">
          <h1>إنجاز<span> ERP</span></h1>
          <p>نظام محاسبي متكامل لإدارة أعمالك</p>
        </div>

        <div className="login-divider"></div>

        {/* تم حذف التبويبات (Tabs) والاكتفاء بتسجيل الدخول فقط */}
        <h2 style={{ textAlign: "center", color: "#1e293b", marginBottom: 20, fontSize: 18 }}>
          <i className="fas fa-lock"></i> تسجيل الدخول
        </h2>

        {error && <div className="login-error"><i className="fas fa-triangle-exclamation"></i> {error}</div>}

        <form className="login-form" onSubmit={handleLogin}>
          <div className="field">
            <label>اسم المستخدم</label>
            <input 
              value={form.username} 
              onChange={set("username")} 
              placeholder="اسم المستخدم" 
              required 
            />
          </div>
          <div className="field">
            <label>كلمة المرور</label>
            <input 
              type="password" 
              value={form.password} 
              onChange={set("password")} 
              placeholder="••••••••" 
              required 
            />
          </div>
          <button type="submit" className="btn-login" disabled={loading}>
            {loading ? (
              <><i className="fas fa-spinner fa-spin"></i> جاري الدخول...</>
            ) : (
              <><i className="fas fa-right-to-bracket"></i> دخول للنظام</>
            )}
          </button>
        </form>

        <p style={{ textAlign: "center", marginTop: 30, fontSize: 12, color: "#94a3b8" }}>
          إنجاز ERP © 2026 — جميع الحقوق محفوظة
        </p>
      </div>
    </div>
  );
}