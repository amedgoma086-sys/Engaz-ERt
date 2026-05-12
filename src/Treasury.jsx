import { useState, useEffect } from "react";
import { apiFetch } from "./App";

function fmt(n) { return Number(n||0).toLocaleString("ar-EG",{minimumFractionDigits:2,maximumFractionDigits:2}); }

const CATEGORIES_IN  = ["إيراد عام","تحصيل من عميل","إيداع رأسمال","إيراد آخر"];
const CATEGORIES_OUT = ["مصروف عام","دفع لمورد","راتب موظف","إيجار","مرافق","مصروف آخر"];

export default function Treasury() {
  const [rows, setRows] = useState([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [showAdd, setShowAdd] = useState(null); // "in" | "out"

  const load = () => {
    setLoading(true);
    let url = "/treasury";
    const params = [];
    if(filter!=="all") params.push(`type=${filter}`);
    if(fromDate) params.push(`from=${fromDate}`);
    if(toDate) params.push(`to=${toDate}`);
    if(params.length) url += "?" + params.join("&");
    apiFetch(url).then(d=>{ setRows(d.rows||[]); setBalance(d.balance||0); }).catch(()=>{}).finally(()=>setLoading(false));
  };
  useEffect(()=>{ load(); },[filter,fromDate,toDate]);

  const totalIn  = rows.filter(r=>r.type==="in").reduce((s,r)=>s+r.amount,0);
  const totalOut = rows.filter(r=>r.type==="out").reduce((s,r)=>s+r.amount,0);

  return (
    <div>
      <div className="stat-grid" style={{gridTemplateColumns:"repeat(3,1fr)",marginBottom:16}}>
        <div className="stat-card blue">
          <div className="stat-label"><i className="fas fa-vault"></i> رصيد الخزينة الحالي</div>
          <div className="stat-value" style={{fontSize:26}}>{fmt(balance)}</div>
        </div>
        <div className="stat-card green">
          <div className="stat-label"><i className="fas fa-arrow-down"></i> إجمالي الوارد</div>
          <div className="stat-value">{fmt(totalIn)}</div>
        </div>
        <div className="stat-card red">
          <div className="stat-label"><i className="fas fa-arrow-up"></i> إجمالي الصادر</div>
          <div className="stat-value">{fmt(totalOut)}</div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div style={{display:"flex",gap:8,flex:1,flexWrap:"wrap",alignItems:"center"}}>
            <div className="tabs" style={{margin:0}}>
              {[["all","الكل"],["in","وارد"],["out","صادر"]].map(([v,l])=>(
                <button key={v} className={`tab-btn${filter===v?" active":""}`} onClick={()=>setFilter(v)}>{l}</button>
              ))}
            </div>
            <input type="date" className="form-control" style={{width:150}} value={fromDate} onChange={e=>setFromDate(e.target.value)}/>
            <input type="date" className="form-control" style={{width:150}} value={toDate} onChange={e=>setToDate(e.target.value)}/>
          </div>
          <div style={{display:"flex",gap:8}}>
            <button className="btn btn-success" onClick={()=>setShowAdd("in")}><i className="fas fa-plus"></i> إيراد وارد</button>
            <button className="btn btn-danger" onClick={()=>setShowAdd("out")}><i className="fas fa-minus"></i> مصروف صادر</button>
          </div>
        </div>

        {loading ? <div className="empty-state"><div className="spinner" style={{margin:"0 auto"}}></div></div>
        : rows.length===0 ? <div className="empty-state"><i className="fas fa-vault"></i><p>لا توجد حركات</p></div>
        : <div className="table-wrap">
            <table>
              <thead><tr><th>التاريخ</th><th>البيان</th><th>التصنيف</th><th>حساب الدفع</th><th>وارد</th><th>صادر</th></tr></thead>
              <tbody>
                {rows.map(r=>(
                  <tr key={r.id}>
                    <td className="text-muted">{r.date}</td>
                    <td>{r.description||r.category}</td>
                    <td><span className="badge badge-sky">{r.category}</span></td>
                    <td className="text-muted text-sm">{ACCOUNT_LABELS[r.account]||r.account}</td>
                    <td className={r.type==="in"?"text-success font-bold":"text-muted"}>{r.type==="in"?`+ ${fmt(r.amount)}`:""}</td>
                    <td className={r.type==="out"?"text-danger font-bold":"text-muted"}>{r.type==="out"?`- ${fmt(r.amount)}`:""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
      </div>

      {showAdd && <AddTreasuryModal type={showAdd} onClose={()=>setShowAdd(null)} onSaved={()=>{load();setShowAdd(null);}}/>}
    </div>
  );
}

const ACCOUNT_LABELS = { cash:"نقدي", bank:"بنكي", instapay:"إنستاباي", wallet:"محفظة" };

function AddTreasuryModal({type, onClose, onSaved}) {
  const isIn = type==="in";
  const [form, setForm] = useState({ type, category:isIn?CATEGORIES_IN[0]:CATEGORIES_OUT[0], amount:"", account:"cash", description:"", date:new Date().toISOString().slice(0,10) });
  const [loading, setLoading] = useState(false);
  const set = f => e => setForm(p=>({...p,[f]:e.target.value}));

  const save = async() => {
    setLoading(true);
    try { await apiFetch("/treasury",{method:"POST",body:form}); onSaved(); }
    catch(e){ alert(e.message); } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{maxWidth:440}}>
        <div className="modal-header">
          <h3 style={{color:isIn?"var(--success)":"var(--danger)"}}>
            <i className={`fas ${isIn?"fa-arrow-down":"fa-arrow-up"}`}></i> {isIn?"إيراد وارد":"مصروف صادر"}
          </h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="form-group"><label>التصنيف</label>
            <select className="form-control" value={form.category} onChange={set("category")}>
              {(isIn?CATEGORIES_IN:CATEGORIES_OUT).map(c=><option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group"><label>المبلغ *</label>
            <input type="number" className="form-control" value={form.amount} onChange={set("amount")} placeholder="0.00"/>
          </div>
          <div className="form-group"><label>حساب الدفع</label>
            <select className="form-control" value={form.account} onChange={set("account")}>
              <option value="cash">نقدي (الخزينة)</option>
              <option value="bank">تحويل بنكي</option>
              <option value="instapay">إنستاباي</option>
              <option value="wallet">محفظة إلكترونية</option>
            </select>
          </div>
          <div className="form-group"><label>البيان / الوصف</label>
            <input className="form-control" value={form.description} onChange={set("description")} placeholder="تفاصيل العملية..."/>
          </div>
          <div className="form-group"><label>التاريخ</label>
            <input type="date" className="form-control" value={form.date} onChange={set("date")}/>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className={`btn ${isIn?"btn-success":"btn-danger"}`} onClick={save} disabled={loading||!form.amount}>
            {loading?"جاري الحفظ...":"تأكيد"}
          </button>
        </div>
      </div>
    </div>
  );
}
