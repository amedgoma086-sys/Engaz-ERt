import { useState } from "react";
import { apiFetch } from "./App";

function fmt(n) { return Number(n||0).toLocaleString("ar-EG",{minimumFractionDigits:2,maximumFractionDigits:2}); }

export default function Reports() {
  const [tab, setTab] = useState("income");
  const [fromDate, setFromDate] = useState(new Date(new Date().getFullYear(),0,1).toISOString().slice(0,10));
  const [toDate, setToDate]     = useState(new Date().toISOString().slice(0,10));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async() => {
    setLoading(true);
    try {
      let d;
      if(tab==="income")    d = await apiFetch(`/reports/income?from=${fromDate}&to=${toDate}`);
      if(tab==="customers") d = await apiFetch("/reports/customers");
      if(tab==="suppliers") d = await apiFetch("/reports/suppliers");
      if(tab==="inventory") d = await apiFetch("/reports/inventory");
      if(tab==="top_sales") d = await apiFetch(`/reports/top-products?type=sale&from=${fromDate}&to=${toDate}`);
      if(tab==="top_buys")  d = await apiFetch(`/reports/top-products?type=purchase&from=${fromDate}&to=${toDate}`);
      setData(d);
    } catch(e){ alert(e.message); } finally { setLoading(false); }
  };

  const TABS = [
    {id:"income",   label:"قائمة الدخل",     icon:"fa-chart-line"},
    {id:"customers",label:"أرصدة العملاء",   icon:"fa-users"},
    {id:"suppliers",label:"أرصدة الموردين",  icon:"fa-truck"},
    {id:"inventory",label:"تقرير المخزون",   icon:"fa-boxes-stacked"},
    {id:"top_sales",label:"أكثر المبيعات",   icon:"fa-fire"},
    {id:"top_buys", label:"أكثر المشتريات",  icon:"fa-cart-shopping"},
  ];

  return (
    <div>
      <div className="tabs" style={{flexWrap:"wrap"}}>
        {TABS.map(t=>(
          <button key={t.id} className={`tab-btn${tab===t.id?" active":""}`} onClick={()=>{setTab(t.id);setData(null);}}>
            <i className={`fas ${t.icon}`}></i> {t.label}
          </button>
        ))}
      </div>

      {/* Date filters + refresh */}
      {["income","top_sales","top_buys"].includes(tab) && (
        <div className="panel" style={{padding:"14px 20px"}}>
          <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
            <span className="text-muted text-sm">من</span>
            <input type="date" className="form-control" style={{width:160}} value={fromDate} onChange={e=>setFromDate(e.target.value)}/>
            <span className="text-muted text-sm">إلى</span>
            <input type="date" className="form-control" style={{width:160}} value={toDate} onChange={e=>setToDate(e.target.value)}/>
            <button className="btn btn-primary" onClick={load} disabled={loading}>
              {loading?<><i className="fas fa-spinner fa-spin"></i> جاري...</>:<><i className="fas fa-rotate"></i> تحديث</>}
            </button>
            {data && <button className="btn btn-secondary" onClick={()=>window.print()}><i className="fas fa-print"></i> طباعة</button>}
          </div>
        </div>
      )}

      {!["income","top_sales","top_buys"].includes(tab) && (
        <div style={{marginBottom:16}}>
          <button className="btn btn-primary" onClick={load} disabled={loading}>
            {loading?<><i className="fas fa-spinner fa-spin"></i> جاري...</>:<><i className="fas fa-rotate"></i> تحميل التقرير</>}
          </button>
          {data && <button className="btn btn-secondary" style={{marginRight:8}} onClick={()=>window.print()}><i className="fas fa-print"></i> طباعة</button>}
        </div>
      )}

      {!data && !loading && <div className="empty-state"><i className="fas fa-chart-bar"></i><p>اضغط "تحميل التقرير" أو "تحديث" لعرض البيانات</p></div>}

      {/* ── قائمة الدخل ── */}
      {data && tab==="income" && (
        <div className="panel">
          <div className="panel-title" style={{marginBottom:20}}><i className="fas fa-chart-line"></i> قائمة الدخل — {fromDate} إلى {toDate}</div>
          <table style={{maxWidth:500}}>
            <tbody>
              <ReportRow label="إيرادات المبيعات" value={data.salesRev} color="success"/>
              <ReportRow label="(−) مردودات المبيعات" value={data.saleReturns} color="danger" minus/>
              <ReportRow label="صافي الإيرادات" value={data.netSales} bold/>
              <tr><td colSpan={2}><hr style={{margin:"8px 0",borderColor:"var(--border)"}}/></td></tr>
              <ReportRow label="(−) تكلفة البضاعة المباعة" value={data.cogs} color="danger" minus/>
              <ReportRow label="مجمل الربح" value={data.grossProfit} bold/>
              <tr><td colSpan={2}><hr style={{margin:"8px 0",borderColor:"var(--border)"}}/></td></tr>
              <ReportRow label="(−) المصروفات التشغيلية" value={data.expensesTotal} color="danger" minus/>
              <ReportRow label="(−) الرواتب والأجور" value={data.salaryCost} color="danger" minus/>
              <tr><td colSpan={2}><hr style={{margin:"8px 0",borderColor:"var(--border)"}}/></td></tr>
              <ReportRow label="صافي الربح" value={data.netProfit} bold big color={data.netProfit>=0?"success":"danger"}/>
            </tbody>
          </table>
        </div>
      )}

      {/* ── العملاء ── */}
      {data && tab==="customers" && (
        <div className="panel">
          <div className="panel-title" style={{marginBottom:16}}><i className="fas fa-users"></i> أرصدة العملاء</div>
          <div className="table-wrap"><table>
            <thead><tr><th>العميل</th><th>الهاتف</th><th>إجمالي المبيعات</th><th>المحصل</th><th>الرصيد</th></tr></thead>
            <tbody>{data.map(c=>(
              <tr key={c.id}>
                <td className="font-bold">{c.name}</td>
                <td className="text-muted">{c.phone||"—"}</td>
                <td>{fmt(c.total_sales)}</td>
                <td className="text-success">{fmt(c.total_paid)}</td>
                <td className={c.balance>0?"text-danger font-bold":"text-success"}>{fmt(Math.abs(c.balance))}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </div>
      )}

      {/* ── الموردين ── */}
      {data && tab==="suppliers" && (
        <div className="panel">
          <div className="panel-title" style={{marginBottom:16}}><i className="fas fa-truck"></i> أرصدة الموردين</div>
          <div className="table-wrap"><table>
            <thead><tr><th>المورد</th><th>الهاتف</th><th>إجمالي المشتريات</th><th>المدفوع</th><th>المستحق</th></tr></thead>
            <tbody>{data.map(c=>(
              <tr key={c.id}>
                <td className="font-bold">{c.name}</td>
                <td className="text-muted">{c.phone||"—"}</td>
                <td>{fmt(c.total_purchases)}</td>
                <td className="text-success">{fmt(c.total_paid)}</td>
                <td className={c.balance<0?"text-danger font-bold":"text-success"}>{fmt(Math.abs(c.balance))}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </div>
      )}

      {/* ── المخزون ── */}
      {data && tab==="inventory" && (
        <div className="panel">
          <div className="panel-title" style={{marginBottom:16}}><i className="fas fa-boxes-stacked"></i> تقرير المخزون</div>
          <div className="table-wrap"><table>
            <thead><tr><th>الصنف</th><th>الكمية</th><th>الوحدة</th><th>سعر الشراء</th><th>سعر البيع</th><th>قيمة المخزون</th><th>قيمة البيع</th></tr></thead>
            <tbody>
              {data.map(p=>(
                <tr key={p.id}>
                  <td className="font-bold">{p.name}</td>
                  <td><span className={`badge ${p.min_qty>0&&p.qty<=p.min_qty?"badge-danger":"badge-success"}`}>{p.qty}</span></td>
                  <td className="text-muted">{p.unit_name||"—"}</td>
                  <td>{fmt(p.cost_price)}</td>
                  <td>{fmt(p.sale_price)}</td>
                  <td className="font-bold">{fmt(p.total_cost_value)}</td>
                  <td className="text-sky">{fmt(p.total_sale_value)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{background:"var(--bg)"}}>
                <td colSpan={5} className="font-bold">الإجمالي</td>
                <td className="font-bold">{fmt(data.reduce((s,p)=>s+p.total_cost_value,0))}</td>
                <td className="font-bold text-sky">{fmt(data.reduce((s,p)=>s+p.total_sale_value,0))}</td>
              </tr>
            </tfoot>
          </table></div>
        </div>
      )}

      {/* ── أكثر مبيعاً / شراءً ── */}
      {data && (tab==="top_sales"||tab==="top_buys") && (
        <div className="panel">
          <div className="panel-title" style={{marginBottom:16}}>
            <i className={`fas ${tab==="top_sales"?"fa-fire":"fa-cart-shopping"}`}></i>
            {tab==="top_sales"?"أكثر الأصناف مبيعاً":"أكثر الأصناف شراءً"}
          </div>
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>الصنف</th><th>الكمية</th><th>الإجمالي</th></tr></thead>
            <tbody>{data.map((p,i)=>(
              <tr key={i}>
                <td className="text-muted">{i+1}</td>
                <td className="font-bold">{p.name}</td>
                <td>{p.total_qty}</td>
                <td className="font-bold text-sky">{fmt(p.total_amount)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </div>
      )}
    </div>
  );
}

function ReportRow({label, value, bold, big, color, minus}) {
  return (
    <tr>
      <td style={{padding:"6px 12px",fontSize:bold?15:14,fontWeight:bold?800:400,color:"var(--text)"}}>{label}</td>
      <td style={{padding:"6px 12px",textAlign:"left",fontSize:big?18:bold?15:14,fontWeight:bold?800:600,
        color:color==="success"?"var(--success)":color==="danger"?"var(--danger)":"var(--navy)"}}>
        {fmt(value)}
      </td>
    </tr>
  );
}
