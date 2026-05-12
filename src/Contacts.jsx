import { useState, useEffect } from "react";
import { apiFetch } from "./App";
import { QuickContactModal } from "./InvoiceBuilder";
function fmt(n) { return Number(n||0).toLocaleString("ar-EG",{minimumFractionDigits:2,maximumFractionDigits:2}); }

export default function Contacts() {
  const [tab, setTab] = useState("customer");
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editContact, setEditContact] = useState(null);
  const [statement, setStatement] = useState(null);
  const [payModal, setPayModal] = useState(null);

  const load = () => {
    setLoading(true);
    apiFetch(`/contacts?type=${tab}`).then(setContacts).catch(()=>{}).finally(()=>setLoading(false));
  };
  useEffect(()=>{ load(); }, [tab]);

  const deleteContact = async(id) => {
    if(!confirm("حذف جهة الاتصال؟")) return;
    await apiFetch(`/contacts/${id}`,{method:"DELETE"}); load();
  };

  const openStatement = async(id) => {
    try { setStatement(await apiFetch(`/contacts/${id}/statement`)); } catch(e){ alert(e.message); }
  };

  const filtered = contacts.filter(c => !search || c.name.includes(search) || c.phone?.includes(search) || c.code?.includes(search));

  const totalBalance = filtered.reduce((s,c)=>s+Math.abs(c.balance),0);
  const debtors = filtered.filter(c=>c.balance>0).length;
  const creditors = filtered.filter(c=>c.balance<0).length;

  return (
    <div>
      <div className="tabs">
        <button className={`tab-btn${tab==="customer"?" active":""}`} onClick={()=>setTab("customer")}><i className="fas fa-users"></i> العملاء</button>
        <button className={`tab-btn${tab==="supplier"?" active":""}`} onClick={()=>setTab("supplier")}><i className="fas fa-truck"></i> الموردون</button>
      </div>

      <div className="stat-grid" style={{gridTemplateColumns:"repeat(3,1fr)",marginBottom:16}}>
        <div className="stat-card blue"><div className="stat-label"><i className="fas fa-users"></i> إجمالي {tab==="customer"?"العملاء":"الموردين"}</div><div className="stat-value">{filtered.length}</div></div>
        <div className="stat-card red"><div className="stat-label"><i className="fas fa-clock"></i> إجمالي الأرصدة المستحقة</div><div className="stat-value">{fmt(totalBalance)}</div></div>
        <div className="stat-card green"><div className="stat-label"><i className="fas fa-chart-pie"></i> {tab==="customer"?"مدينون":"دائنون"}</div><div className="stat-value">{debtors}</div></div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <input className="form-control" style={{width:260}} placeholder="بحث بالاسم أو الهاتف أو الكود..." value={search} onChange={e=>setSearch(e.target.value)}/>
          <button className="btn btn-primary" onClick={()=>setShowAdd(true)}>
            <i className="fas fa-plus"></i> {tab==="customer"?"عميل جديد":"مورد جديد"}
          </button>
        </div>

        {loading ? <div className="empty-state"><div className="spinner" style={{margin:"0 auto"}}></div></div>
        : filtered.length===0 ? <div className="empty-state"><i className="fas fa-users"></i><p>لا يوجد {tab==="customer"?"عملاء":"موردون"}</p></div>
        : <div className="table-wrap">
            <table>
              <thead><tr><th>الكود</th><th>الاسم</th><th>الهاتف</th><th>العنوان</th><th>الرصيد</th><th>إجراءات</th></tr></thead>
              <tbody>
                {filtered.map(c=>(
                  <tr key={c.id}>
                    <td className="text-muted text-sm">{c.code}</td>
                    <td className="font-bold">{c.name}</td>
                    <td>{c.phone||"—"}</td>
                    <td className="text-muted">{c.address||"—"}</td>
                    <td>
                      <span className={`font-bold ${c.balance>0?"text-danger":c.balance<0?"text-success":"text-muted"}`}>
                        {fmt(Math.abs(c.balance))}
                        {c.balance>0?" (مدين)":c.balance<0?" (دائن)":""}
                      </span>
                    </td>
                    <td style={{display:"flex",gap:4}}>
                      <button className="btn btn-ghost btn-sm" onClick={()=>openStatement(c.id)}><i className="fas fa-file-lines"></i> كشف حساب</button>
                      <button className="btn-icon edit" onClick={()=>setEditContact(c)}><i className="fas fa-pen"></i></button>
                      <button className="btn-icon delete" onClick={()=>deleteContact(c.id)}><i className="fas fa-trash"></i></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
      </div>

      {/* Add Modal */}
      {showAdd && <QuickContactModal type={tab} onClose={()=>setShowAdd(false)} onSaved={()=>{load();setShowAdd(false);}}/>}

      {/* Edit Modal */}
      {editContact && <EditContactModal contact={editContact} onClose={()=>setEditContact(null)} onSaved={()=>{load();setEditContact(null);}}/>}

      {/* Statement Modal */}
      {statement && <StatementModal data={statement} onClose={()=>setStatement(null)} onPay={(c)=>setPayModal(c)} onRefresh={()=>openStatement(statement.contact.id)}/>}

      {/* Pay Modal */}
      {payModal && <PayModal contact={payModal} onClose={()=>setPayModal(null)} onSaved={()=>{load();setPayModal(null);if(statement)openStatement(statement.contact.id);}}/>}
    </div>
  );
}

function EditContactModal({contact, onClose, onSaved}) {
  const [form, setForm] = useState({...contact});
  const [loading, setLoading] = useState(false);
  const set = f => e => setForm(p=>({...p,[f]:e.target.value}));
  const save = async() => {
    setLoading(true);
    try { await apiFetch(`/contacts/${contact.id}`,{method:"PUT",body:form}); onSaved(); }
    catch(e){ alert(e.message); } finally { setLoading(false); }
  };
  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-header"><h3><i className="fas fa-pen"></i> تعديل بيانات</h3><button className="modal-close" onClick={onClose}>×</button></div>
        <div className="modal-body">
          <div className="form-row">
            <div className="form-group"><label>الاسم *</label><input className="form-control" value={form.name} onChange={set("name")}/></div>
            <div className="form-group"><label>الكود</label><input className="form-control" value={form.code||""} onChange={set("code")}/></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>الهاتف</label><input className="form-control" value={form.phone||""} onChange={set("phone")}/></div>
            <div className="form-group"><label>البريد الإلكتروني</label><input className="form-control" value={form.email||""} onChange={set("email")}/></div>
          </div>
          <div className="form-group"><label>العنوان</label><input className="form-control" value={form.address||""} onChange={set("address")}/></div>
          <div className="form-group"><label>الرقم الضريبي</label><input className="form-control" value={form.tax_number||""} onChange={set("tax_number")}/></div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={save} disabled={loading||!form.name}>{loading?"جاري الحفظ...":"حفظ"}</button>
        </div>
      </div>
    </div>
  );
}

function StatementModal({data, onClose, onPay, onRefresh}) {
  const { contact, invoices, payments } = data;
  const balance = contact.balance;
  const PAY_LABELS = {cash:"نقداً",partial:"جزئي",credit:"آجل"};

  // دمج الحركات
  const movements = [
    ...(invoices||[]).map(i=>({
      date: i.date, type:"invoice",
      label: `فاتورة ${i.type==="sale"?"مبيعات":"مشتريات"} رقم ${i.ref_no}`,
      debit:  (i.type==="sale"||i.type==="purchase_return") ? i.amount : 0,
      credit: (i.type==="purchase"||i.type==="sale_return") ? i.amount : 0,
      paid: i.paid, ref: i.ref_no,
    })),
    ...(payments||[]).map(p=>({
      date: p.date, type:"payment",
      label: `سداد / تحصيل`,
      debit:  p.type==="payment" ? p.amount : 0,
      credit: p.type==="collection" ? p.amount : 0,
      ref: "—",
    })),
  ].sort((a,b)=>a.date>b.date?1:-1);

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal modal-xl" style={{maxHeight:"90vh"}}>
        <div className="modal-header">
          <h3><i className="fas fa-file-lines"></i> كشف حساب — {contact.name}</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="statement-header">
            <div>
              <p style={{opacity:.7,fontSize:13}}>الرصيد الحالي</p>
              <div className={`statement-balance ${balance>0?"red":balance<0?"green":""}`}>{fmt(Math.abs(balance))}</div>
              <p style={{opacity:.7,fontSize:13}}>{balance>0?"مستحق عليه":balance<0?"مستحق له":"متسوي"}</p>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:8,alignItems:"flex-end"}}>
              <p style={{opacity:.7,fontSize:12}}>كود: {contact.code} | هاتف: {contact.phone||"—"}</p>
              <button className="btn btn-primary btn-sm" onClick={()=>onPay(contact)}>
                <i className="fas fa-money-bill-wave"></i> {balance>0?"تسجيل تحصيل":"تسجيل سداد"}
              </button>
              <button className="btn btn-secondary btn-sm" onClick={()=>window.print()}>
                <i className="fas fa-print"></i> طباعة
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead><tr><th>التاريخ</th><th>البيان</th><th>المرجع</th><th>مدين</th><th>دائن</th></tr></thead>
              <tbody>
                {movements.length===0
                  ? <tr><td colSpan={5} className="text-center text-muted" style={{padding:20}}>لا توجد حركات</td></tr>
                  : movements.map((m,i)=>(
                    <tr key={i}>
                      <td className="text-muted">{m.date}</td>
                      <td>{m.label}</td>
                      <td className="text-muted text-sm">{m.ref}</td>
                      <td className={m.debit>0?"text-danger font-bold":"text-muted"}>{m.debit>0?fmt(m.debit):"—"}</td>
                      <td className={m.credit>0?"text-success font-bold":"text-muted"}>{m.credit>0?fmt(m.credit):"—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>إغلاق</button>
        </div>
      </div>
    </div>
  );
}

function PayModal({contact, onClose, onSaved}) {
  const isCustomer = contact.type==="customer";
  const [form, setForm] = useState({ amount:"", account:"cash", date:new Date().toISOString().slice(0,10), notes:"" });
  const [loading, setLoading] = useState(false);
  const set = f => e => setForm(p=>({...p,[f]:e.target.value}));

  const save = async() => {
    setLoading(true);
    try {
      await apiFetch("/payments",{method:"POST",body:{
        contact_id: contact.id,
        type: isCustomer ? "collection" : "payment",
        amount: form.amount, account: form.account, date: form.date, notes: form.notes,
      }});
      onSaved();
    } catch(e){ alert(e.message); } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{maxWidth:420}}>
        <div className="modal-header">
          <h3><i className="fas fa-money-bill-wave"></i> {isCustomer?"تحصيل من":"سداد لـ"} {contact.name}</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="alert alert-warning">
            <i className="fas fa-info-circle"></i> الرصيد الحالي: <strong>{fmt(Math.abs(contact.balance))}</strong>
          </div>
          <div className="form-group"><label>المبلغ *</label><input type="number" className="form-control" value={form.amount} onChange={set("amount")} placeholder="0.00"/></div>
          <div className="form-group"><label>طريقة الدفع</label>
            <select className="form-control" value={form.account} onChange={set("account")}>
              <option value="cash">نقدي (الخزينة)</option>
              <option value="bank">تحويل بنكي</option>
              <option value="instapay">إنستاباي</option>
              <option value="wallet">محفظة إلكترونية</option>
            </select>
          </div>
          <div className="form-group"><label>التاريخ</label><input type="date" className="form-control" value={form.date} onChange={set("date")}/></div>
          <div className="form-group"><label>ملاحظات</label><input className="form-control" value={form.notes} onChange={set("notes")}/></div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={save} disabled={loading||!form.amount}>{loading?"جاري الحفظ...":"تأكيد"}</button>
        </div>
      </div>
    </div>
  );
}
