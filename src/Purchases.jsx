import { useState, useEffect } from "react";
import { apiFetch } from "./App";
import { QuickProductModal } from "./InvoiceBuilder";
import { InvoiceBuilder } from "./InvoiceBuilder";
function fmt(n) { return Number(n||0).toLocaleString("ar-EG",{minimumFractionDigits:2,maximumFractionDigits:2}); }
const PAY_LABELS = { cash:"نقداً", partial:"جزئي", credit:"آجل" };
const PAY_COLORS = { cash:"badge-success", partial:"badge-warning", credit:"badge-danger" };

export default function Purchases() {
  const [tab, setTab] = useState("purchase");
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [viewInv, setViewInv] = useState(null);
  const [company, setCompany] = useState(null);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  useEffect(() => { apiFetch("/company").then(setCompany).catch(()=>{}); }, []);

  const load = () => {
    setLoading(true);
    let url = `/invoices?type=${tab}`;
    if (fromDate) url += `&from=${fromDate}`;
    if (toDate) url += `&to=${toDate}`;
    apiFetch(url).then(setInvoices).catch(()=>{}).finally(()=>setLoading(false));
  };
  useEffect(()=>{ load(); }, [tab, fromDate, toDate]);

  const deleteInv = async(id) => {
    if(!confirm("حذف هذه الفاتورة؟")) return;
    try { await apiFetch(`/invoices/${id}`,{method:"DELETE"}); load(); }
    catch(e){ alert(e.message); }
  };

  const openView = async(id) => {
    try { setViewInv(await apiFetch(`/invoices/${id}`)); } catch(e){ alert(e.message); }
  };

  const filtered = invoices.filter(i => !search || i.invoice_no?.includes(search) || i.contact_name?.includes(search));
  const totals = {
    total: filtered.reduce((s,i)=>s+i.total,0),
    paid:  filtered.reduce((s,i)=>s+i.paid,0),
    remaining: filtered.reduce((s,i)=>s+i.remaining,0),
  };

  return (
    <div>
      <div className="tabs">
        <button className={`tab-btn${tab==="purchase"?" active":""}`} onClick={()=>setTab("purchase")}>
          <i className="fas fa-cart-shopping"></i> فواتير المشتريات
        </button>
        <button className={`tab-btn${tab==="purchase_return"?" active":""}`} onClick={()=>setTab("purchase_return")}>
          <i className="fas fa-rotate-left"></i> مردودات المشتريات
        </button>
      </div>

      <div className="stat-grid" style={{gridTemplateColumns:"repeat(3,1fr)",marginBottom:16}}>
        <div className="stat-card orange"><div className="stat-label"><i className="fas fa-list"></i> إجمالي الفواتير</div><div className="stat-value">{fmt(totals.total)}</div></div>
        <div className="stat-card green"><div className="stat-label"><i className="fas fa-check"></i> المدفوع</div><div className="stat-value">{fmt(totals.paid)}</div></div>
        <div className="stat-card red"><div className="stat-label"><i className="fas fa-clock"></i> المستحق للمورد</div><div className="stat-value">{fmt(totals.remaining)}</div></div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div style={{display:"flex",gap:8,flex:1,flexWrap:"wrap"}}>
            <input className="form-control" style={{width:200}} placeholder="بحث برقم أو مورد..." value={search} onChange={e=>setSearch(e.target.value)}/>
            <input type="date" className="form-control" style={{width:160}} value={fromDate} onChange={e=>setFromDate(e.target.value)}/>
            <input type="date" className="form-control" style={{width:160}} value={toDate} onChange={e=>setToDate(e.target.value)}/>
          </div>
          <button className="btn btn-primary" onClick={()=>setShowNew(true)}>
            <i className="fas fa-plus"></i> {tab==="purchase"?"فاتورة مشتريات جديدة":"مردود مشتريات جديد"}
          </button>
        </div>

        {loading ? <div className="empty-state"><div className="spinner" style={{margin:"0 auto"}}></div></div>
        : filtered.length===0 ? <div className="empty-state"><i className="fas fa-cart-shopping"></i><p>لا توجد فواتير</p></div>
        : <div className="table-wrap">
            <table>
              <thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>المورد</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>السداد</th><th>إجراءات</th></tr></thead>
              <tbody>
                {filtered.map(inv=>(
                  <tr key={inv.id}>
                    <td className="font-bold text-sky">{inv.invoice_no}</td>
                    <td className="text-muted">{inv.date}</td>
                    <td>{inv.contact_name||"—"}</td>
                    <td className="font-bold">{fmt(inv.total)}</td>
                    <td className="text-success">{fmt(inv.paid)}</td>
                    <td className={inv.remaining>0?"text-danger":"text-success"}>{fmt(inv.remaining)}</td>
                    <td><span className={`badge ${PAY_COLORS[inv.payment_method]}`}>{PAY_LABELS[inv.payment_method]}</span></td>
                    <td style={{display:"flex",gap:4}}>
                      <button className="btn-icon view" onClick={()=>openView(inv.id)}><i className="fas fa-eye"></i></button>
                      <button className="btn-icon delete" onClick={()=>deleteInv(inv.id)}><i className="fas fa-trash"></i></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
      </div>

      {showNew && (
        <div className="modal-overlay">
          <div className="modal modal-xl">
            <div className="modal-header">
              <h3><i className="fas fa-cart-shopping"></i> {tab==="purchase"?"فاتورة مشتريات":"مردود مشتريات"}</h3>
              <button className="modal-close" onClick={()=>setShowNew(false)}>×</button>
            </div>
            <div className="modal-body">
              <InvoiceBuilder type={tab} company={company} onClose={()=>setShowNew(false)} onSaved={()=>{load();setShowNew(false);}}/>
            </div>
          </div>
        </div>
      )}

      {viewInv && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setViewInv(null)}>
          <div className="modal modal-lg">
            <div className="modal-header">
              <h3><i className="fas fa-eye"></i> {viewInv.invoice_no}</h3>
              <button className="modal-close" onClick={()=>setViewInv(null)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:16}}>
                <div><p className="text-muted text-sm">المورد</p><p className="font-bold">{viewInv.contact_name||"—"}</p></div>
                <div><p className="text-muted text-sm">التاريخ</p><p className="font-bold">{viewInv.date}</p></div>
                <div><p className="text-muted text-sm">الإجمالي</p><p className="font-bold text-sky" style={{fontSize:18}}>{fmt(viewInv.total)}</p></div>
                <div><p className="text-muted text-sm">السداد</p><p><span className={`badge ${PAY_COLORS[viewInv.payment_method]}`}>{PAY_LABELS[viewInv.payment_method]}</span></p></div>
              </div>
              <table><thead><tr><th>الصنف</th><th>الكمية</th><th>التكلفة</th><th>الإجمالي</th></tr></thead>
                <tbody>{viewInv.items?.map((it,i)=>(
                  <tr key={i}><td>{it.name}</td><td>{it.qty}</td><td>{fmt(it.price)}</td><td className="font-bold">{fmt(it.total)}</td></tr>
                ))}</tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={()=>window.print()}><i className="fas fa-print"></i> طباعة</button>
              <button className="btn btn-secondary" onClick={()=>setViewInv(null)}>إغلاق</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
