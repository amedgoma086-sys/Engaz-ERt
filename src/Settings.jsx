import { useState, useEffect } from "react";
import { apiFetch } from "./App";

export default function Settings() {
  const [tab, setTab] = useState("company");
  const [company, setCompany] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [editUser, setEditUser] = useState(null);

  useEffect(() => {
    apiFetch("/company").then(setCompany).catch(()=>{});
    apiFetch("/users").then(setUsers).catch(()=>{});
  }, []);

  const saveCompany = async() => {
    setLoading(true);
    try { await apiFetch("/company",{method:"PUT",body:company}); setSaved(true); setTimeout(()=>setSaved(false),2000); }
    catch(e){ alert(e.message); } finally { setLoading(false); }
  };

  const deleteUser = async(id) => {
    if(!confirm("حذف هذا المستخدم؟")) return;
    await apiFetch(`/users/${id}`,{method:"DELETE"});
    setUsers(u=>u.filter(x=>x.id!==id));
  };

  const handleLogo = (e) => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => setCompany(c=>({...c,logo:ev.target.result}));
    reader.readAsDataURL(file);
  };

  const backup = async() => {
    const data = await apiFetch("/backup");
    const blob = new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `engaz-backup-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
  };

  const TABS = [
    {id:"company",  label:"بيانات الشركة",    icon:"fa-building"},
    {id:"general",  label:"الإعدادات العامة", icon:"fa-sliders"},
    {id:"users",    label:"المستخدمون",        icon:"fa-users-gear"},
    {id:"backup",   label:"النسخ الاحتياطي",  icon:"fa-database"},
    {id:"about",    label:"عن التطبيق",        icon:"fa-circle-info"},
  ];

  if(!company) return <div className="empty-state"><div className="spinner" style={{margin:"0 auto"}}></div></div>;

  return (
    <div>
      <div className="tabs" style={{flexWrap:"wrap"}}>
        {TABS.map(t=>(
          <button key={t.id} className={`tab-btn${tab===t.id?" active":""}`} onClick={()=>setTab(t.id)}>
            <i className={`fas ${t.icon}`}></i> {t.label}
          </button>
        ))}
      </div>

      {/* ── بيانات الشركة ── */}
      {tab==="company" && (
        <div className="panel">
          <div className="panel-title" style={{marginBottom:20}}><i className="fas fa-building"></i> بيانات الشركة</div>
          {saved && <div className="alert alert-success"><i className="fas fa-check-circle"></i> تم الحفظ بنجاح</div>}

          <div style={{display:"flex",gap:20,marginBottom:20,alignItems:"center"}}>
            {company.logo
              ? <img src={company.logo} alt="logo" style={{width:80,height:80,borderRadius:12,objectFit:"contain",border:"1px solid var(--border)"}}/>
              : <div style={{width:80,height:80,borderRadius:12,background:"var(--bg)",display:"flex",alignItems:"center",justifyContent:"center",border:"1px solid var(--border)"}}>
                  <i className="fas fa-building" style={{fontSize:32,color:"var(--text-3)"}}></i>
                </div>}
            <div>
              <p className="text-muted text-sm" style={{marginBottom:6}}>شعار الشركة (Logo)</p>
              <label className="btn btn-secondary btn-sm" style={{cursor:"pointer"}}>
                <i className="fas fa-upload"></i> رفع شعار
                <input type="file" accept="image/*" style={{display:"none"}} onChange={handleLogo}/>
              </label>
              {company.logo && <button className="btn btn-ghost btn-sm" style={{marginRight:8}} onClick={()=>setCompany(c=>({...c,logo:null}))}>حذف</button>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group"><label>اسم الشركة *</label><input className="form-control" value={company.name||""} onChange={e=>setCompany(c=>({...c,name:e.target.value}))}/></div>
            <div className="form-group"><label>رقم الهاتف</label><input className="form-control" value={company.phone||""} onChange={e=>setCompany(c=>({...c,phone:e.target.value}))}/></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>البريد الإلكتروني</label><input className="form-control" value={company.email||""} onChange={e=>setCompany(c=>({...c,email:e.target.value}))}/></div>
            <div className="form-group"><label>الرقم الضريبي</label><input className="form-control" value={company.tax_number||""} onChange={e=>setCompany(c=>({...c,tax_number:e.target.value}))}/></div>
          </div>
          <div className="form-group"><label>العنوان</label><input className="form-control" value={company.address||""} onChange={e=>setCompany(c=>({...c,address:e.target.value}))}/></div>
          <div className="form-group"><label>الشروط والأحكام (تظهر أسفل الفواتير)</label>
            <textarea className="form-control" rows={3} value={company.terms||""} onChange={e=>setCompany(c=>({...c,terms:e.target.value}))}/>
          </div>
          <button className="btn btn-primary" onClick={saveCompany} disabled={loading}>
            {loading?<><i className="fas fa-spinner fa-spin"></i> جاري الحفظ...</>:<><i className="fas fa-floppy-disk"></i> حفظ البيانات</>}
          </button>
        </div>
      )}

      {/* ── الإعدادات العامة ── */}
      {tab==="general" && (
        <div className="panel">
          <div className="panel-title" style={{marginBottom:20}}><i className="fas fa-sliders"></i> الإعدادات العامة</div>
          {saved && <div className="alert alert-success"><i className="fas fa-check-circle"></i> تم الحفظ بنجاح</div>}
          <div className="form-row">
            <div className="form-group"><label>العملة</label>
              <select className="form-control" value={company.currency||"ج.م"} onChange={e=>setCompany(c=>({...c,currency:e.target.value}))}>
                <option value="ج.م">جنيه مصري (ج.م)</option>
                <option value="SAR">ريال سعودي (SAR)</option>
                <option value="AED">درهم إماراتي (AED)</option>
                <option value="USD">دولار أمريكي (USD)</option>
              </select>
            </div>
            <div className="form-group"><label>بادئة فواتير المبيعات</label>
              <input className="form-control" value={company.invoice_prefix||"INV"} onChange={e=>setCompany(c=>({...c,invoice_prefix:e.target.value}))}/>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>بادئة فواتير المشتريات</label>
              <input className="form-control" value={company.purchase_prefix||"PUR"} onChange={e=>setCompany(c=>({...c,purchase_prefix:e.target.value}))}/>
            </div>
            <div className="form-group"><label>نسبة الضريبة الافتراضية %</label>
              <input type="number" className="form-control" value={company.tax_rate||0} onChange={e=>setCompany(c=>({...c,tax_rate:e.target.value}))}/>
            </div>
          </div>
          <div className="form-check" style={{marginBottom:20}}>
            <input type="checkbox" id="taxEnabled" checked={!!company.tax_enabled} onChange={e=>setCompany(c=>({...c,tax_enabled:e.target.checked?1:0}))}/>
            <label htmlFor="taxEnabled">تفعيل الضريبة افتراضياً في الفواتير</label>
          </div>
          <button className="btn btn-primary" onClick={saveCompany} disabled={loading}>
            {loading?"جاري الحفظ...":"حفظ الإعدادات"}
          </button>
        </div>
      )}

      {/* ── المستخدمون ── */}
      {tab==="users" && (
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title"><i className="fas fa-users-gear"></i> إدارة المستخدمين</div>
            <button className="btn btn-primary" onClick={()=>setShowAddUser(true)}><i className="fas fa-plus"></i> مستخدم جديد</button>
          </div>
          {users.length===0 ? <div className="empty-state"><i className="fas fa-users"></i><p>لا يوجد مستخدمون</p></div>
          : <div className="table-wrap"><table>
              <thead><tr><th>الاسم</th><th>المسمى الوظيفي</th><th>الهاتف</th><th>الصلاحية</th><th>الحالة</th><th>إجراءات</th></tr></thead>
              <tbody>{users.map(u=>(
                <tr key={u.id}>
                  <td className="font-bold">{u.username}</td>
                  <td>{u.job_title||"—"}</td>
                  <td>{u.phone||"—"}</td>
                  <td><span className={`badge ${u.role==="admin"?"badge-danger":"badge-sky"}`}>{u.role==="admin"?"مدير":"مستخدم"}</span></td>
                  <td><span className={`badge ${u.active?"badge-success":"badge-warning"}`}>{u.active?"نشط":"موقوف"}</span></td>
                  <td style={{display:"flex",gap:4}}>
                    <button className="btn-icon edit" onClick={()=>setEditUser(u)}><i className="fas fa-pen"></i></button>
                    <button className="btn-icon delete" onClick={()=>deleteUser(u.id)}><i className="fas fa-trash"></i></button>
                  </td>
                </tr>
              ))}</tbody>
            </table></div>}
        </div>
      )}

      {/* ── النسخ الاحتياطي ── */}
      {tab==="backup" && (
        <div className="panel">
          <div className="panel-title" style={{marginBottom:20}}><i className="fas fa-database"></i> النسخ الاحتياطي</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20}}>
            <div style={{background:"var(--bg)",borderRadius:12,padding:24,textAlign:"center"}}>
              <i className="fas fa-download" style={{fontSize:40,color:"var(--sky)",marginBottom:12,display:"block"}}></i>
              <h3 style={{marginBottom:8}}>تصدير نسخة احتياطية</h3>
              <p className="text-muted" style={{fontSize:13,marginBottom:16}}>احفظ جميع بيانات شركتك في ملف JSON</p>
              <button className="btn btn-primary" onClick={backup}><i className="fas fa-download"></i> تصدير Backup</button>
            </div>
            <div style={{background:"var(--bg)",borderRadius:12,padding:24,textAlign:"center"}}>
              <i className="fas fa-upload" style={{fontSize:40,color:"var(--warning)",marginBottom:12,display:"block"}}></i>
              <h3 style={{marginBottom:8}}>استعادة نسخة احتياطية</h3>
              <p className="text-muted" style={{fontSize:13,marginBottom:16}}>استيراد بيانات من ملف Backup سابق</p>
              <p className="text-muted text-sm">قريباً...</p>
            </div>
          </div>
        </div>
      )}

      {/* ── عن التطبيق ── */}
      {tab==="about" && (
        <div className="panel" style={{textAlign:"center",padding:40}}>
          <div style={{fontSize:60,marginBottom:16}}>📊</div>
          <h2 style={{fontSize:28,fontWeight:900,color:"var(--navy)",marginBottom:6}}>إنجاز <span style={{color:"var(--sky)"}}>ERP</span></h2>
          <p style={{color:"var(--text-2)",marginBottom:4}}>الإصدار 1.0.0</p>
          <p style={{color:"var(--text-3)",fontSize:13,marginBottom:24}}>نظام محاسبي ERP متكامل لإدارة الأعمال</p>
          <div style={{display:"inline-flex",flexDirection:"column",gap:8,textAlign:"right",background:"var(--bg)",borderRadius:12,padding:"16px 24px"}}>
            {[["المطور","شركة ويب ماكس للتكنولوجيا"],["التقنية","React + Node.js + SQLite"],["الترخيص","جميع الحقوق محفوظة © 2026"],["الدعم الفني","info@engaz-erp.site"]].map(([k,v])=>(
              <div key={k} style={{display:"flex",gap:12}}>
                <span style={{fontWeight:700,color:"var(--text-2)",minWidth:100}}>{k}:</span>
                <span style={{color:"var(--text)"}}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {showAddUser && <UserModal onClose={()=>setShowAddUser(false)} onSaved={u=>{setUsers(prev=>[...prev,u]);setShowAddUser(false);}}/>}
      {editUser && <UserModal user={editUser} onClose={()=>setEditUser(null)} onSaved={u=>{setUsers(prev=>prev.map(x=>x.id===u.id?u:x));setEditUser(null);}}/>}
    </div>
  );
}

const ALL_MODULES = ["dashboard","sales","purchases","inventory","contacts","treasury","reports","settings"];
const MODULE_LABELS = { dashboard:"الرئيسية",sales:"المبيعات",purchases:"المشتريات",inventory:"المخزون",contacts:"العملاء والموردون",treasury:"الخزينة",reports:"التقارير",settings:"الإعدادات" };

function UserModal({user, onClose, onSaved}) {
  const isEdit = !!user;
  const [form, setForm] = useState({ username:user?.username||"", job_title:user?.job_title||"", phone:user?.phone||"", role:user?.role||"user", password:"", permissions:user?(JSON.parse(user.permissions||"[]")):["dashboard"], active:user?.active??1 });
  const [loading, setLoading] = useState(false);
  const set = f => e => setForm(p=>({...p,[f]:e.target.value}));
  const togglePerm = m => setForm(p=>({...p,permissions:p.permissions.includes(m)?p.permissions.filter(x=>x!==m):[...p.permissions,m]}));
  const toggleAll = () => setForm(p=>({...p,permissions:p.permissions.includes("all")?[]:["all"]}));

  const save = async() => {
    setLoading(true);
    try {
      if(isEdit) {
        await apiFetch(`/users/${user.id}`,{method:"PUT",body:form});
        onSaved({...user,...form});
      } else {
        const r = await apiFetch("/users",{method:"POST",body:form});
        onSaved({...form,id:r.id});
      }
    } catch(e){ alert(e.message); } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header"><h3><i className="fas fa-user-gear"></i> {isEdit?"تعديل مستخدم":"مستخدم جديد"}</h3><button className="modal-close" onClick={onClose}>×</button></div>
        <div className="modal-body">
          <div className="form-row">
            <div className="form-group"><label>اسم المستخدم *</label><input className="form-control" value={form.username} onChange={set("username")}/></div>
            <div className="form-group"><label>كلمة المرور {isEdit?"(اتركها فارغة لعدم التغيير)":"*"}</label><input type="password" className="form-control" value={form.password} onChange={set("password")}/></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>المسمى الوظيفي</label><input className="form-control" value={form.job_title} onChange={set("job_title")}/></div>
            <div className="form-group"><label>الهاتف</label><input className="form-control" value={form.phone} onChange={set("phone")}/></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>الصلاحية</label>
              <select className="form-control" value={form.role} onChange={set("role")}>
                <option value="user">مستخدم عادي</option>
                <option value="admin">مدير</option>
              </select>
            </div>
            <div className="form-group"><label>الحالة</label>
              <select className="form-control" value={form.active} onChange={e=>setForm(p=>({...p,active:parseInt(e.target.value)}))}>
                <option value={1}>نشط</option>
                <option value={0}>موقوف</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>صلاحيات الوصول</label>
            <div style={{display:"flex",flexWrap:"wrap",gap:8,background:"var(--bg)",borderRadius:8,padding:12}}>
              <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer"}}>
                <input type="checkbox" checked={form.permissions.includes("all")} onChange={toggleAll}/> الكل
              </label>
              {ALL_MODULES.map(m=>(
                <label key={m} style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer"}}>
                  <input type="checkbox" checked={form.permissions.includes("all")||form.permissions.includes(m)} onChange={()=>togglePerm(m)}/> {MODULE_LABELS[m]}
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={save} disabled={loading||!form.username||(isEdit?false:!form.password)}>
            {loading?"جاري الحفظ...":isEdit?"حفظ التعديلات":"إضافة مستخدم"}
          </button>
        </div>
      </div>
    </div>
  );
}
