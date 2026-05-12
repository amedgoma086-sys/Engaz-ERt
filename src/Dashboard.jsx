import { useEffect, useState } from "react";
import { apiFetch } from "./App";

function fmt(n) { return Number(n || 0).toLocaleString("ar-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/dashboard").then(setData).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="empty-state"><div className="spinner" style={{ margin: "0 auto" }}></div></div>;
  if (!data) return null;

  const maxSales = Math.max(...(data.salesChart || []).map(r => r.total), 1);

  const stats = [
    { label: "إجمالي المبيعات", value: fmt(data.sales), icon: "fa-file-invoice-dollar", color: "blue" },
    { label: "إجمالي المشتريات", value: fmt(data.purchases), icon: "fa-cart-shopping", color: "orange" },
    { label: "صافي الربح", value: fmt(data.profit), icon: "fa-chart-line", color: "green" },
    { label: "رصيد الخزينة", value: fmt(data.treasury), icon: "fa-vault", color: "sky" },
    { label: "مديونية العملاء", value: fmt(data.customers_debt), icon: "fa-users", color: "purple" },
    { label: "المستحق للموردين", value: fmt(data.suppliers_debt), icon: "fa-truck", color: "red" },
    { label: "إجمالي المصروفات", value: fmt(data.expenses), icon: "fa-money-bill-wave", color: "warning" },
    { label: "إجمالي الرواتب", value: fmt(data.salaries), icon: "fa-id-badge", color: "orange" },
  ];

  return (
    <div>
      <div className="stat-grid">
        {stats.map(s => (
          <div key={s.label} className={`stat-card ${s.color}`}>
            <div className="stat-label"><i className={`fas ${s.icon}`}></i> {s.label}</div>
            <div className="stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {/* مبيعات آخر 7 أيام */}
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title"><i className="fas fa-chart-bar"></i> المبيعات (آخر 7 أيام)</div>
          </div>
          {data.salesChart?.length > 0 ? (
            <div>
              <div className="mini-chart" style={{ height: 100, alignItems: "flex-end" }}>
                {data.salesChart.map((r, i) => (
                  <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                    <span style={{ fontSize: 10, color: "var(--text-3)" }}>{fmt(r.total)}</span>
                    <div
                      className="mini-chart-bar"
                      style={{ height: `${(r.total / maxSales) * 80}px`, opacity: .85 }}
                    ></div>
                    <span style={{ fontSize: 10, color: "var(--text-3)", transform: "rotate(-30deg)", transformOrigin: "top right" }}>
                      {r.date?.slice(5)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : <div className="empty-state" style={{ padding: "30px 0" }}><i className="fas fa-chart-bar"></i><p>لا توجد مبيعات بعد</p></div>}
        </div>

        {/* تنبيهات المخزون */}
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title"><i className="fas fa-triangle-exclamation"></i> تنبيهات المخزون</div>
          </div>
          {data.lowStock?.length > 0 ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>الصنف</th><th>الكمية</th><th>الحد الأدنى</th></tr></thead>
                <tbody>
                  {data.lowStock.map((p, i) => (
                    <tr key={i}>
                      <td>{p.name}</td>
                      <td><span className="badge badge-danger">{p.qty}</span></td>
                      <td>{p.min_qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state" style={{ padding: "30px 0" }}>
              <i className="fas fa-circle-check" style={{ color: "var(--success)" }}></i>
              <p>المخزون في وضع ممتاز</p>
            </div>
          )}
        </div>
      </div>

      {/* آخر العمليات */}
      <div className="panel">
        <div className="panel-head">
          <div className="panel-title"><i className="fas fa-clock-rotate-left"></i> آخر العمليات</div>
        </div>
        {data.recentOps?.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th><th>النوع</th></tr></thead>
              <tbody>
                {data.recentOps.map((op, i) => (
                  <tr key={i}>
                    <td className="text-muted">{op.date}</td>
                    <td>{op.label}</td>
                    <td className={op.type === "in" ? "text-success font-bold" : "text-danger font-bold"}>
                      {op.type === "in" ? "+" : "-"}{fmt(op.amount)}
                    </td>
                    <td>
                      <span className={`badge ${op.type === "in" ? "badge-success" : "badge-danger"}`}>
                        {op.type === "in" ? "وارد" : "صادر"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty-state" style={{ padding: "30px 0" }}><i className="fas fa-inbox"></i><p>لا توجد عمليات بعد</p></div>}
      </div>
    </div>
  );
}
