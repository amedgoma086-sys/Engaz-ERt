import { useState, useEffect } from "react";
import { apiFetch } from "./App";
import { QuickProductModal } from "./InvoiceBuilder";
function fmt(n) { return Number(n||0).toLocaleString("ar-EG",{minimumFractionDigits:2,maximumFractionDigits:2}); }

export default function Inventory() {
  const [tab, setTab] = useState("products");
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showAddWarehouse, setShowAddWarehouse] = useState(false);
  const [showAddCat, setShowAddCat] = useState(false);
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [whForm, setWhForm] = useState({name:"",address:""});
  const [catName, setCatName] = useState("");
  const [unitName, setUnitName] = useState("");

  const loadAll = () => {
    setLoading(true);
    Promise.all([
      apiFetch("/products"),
      apiFetch("/warehouses"),
      apiFetch("/categories"),
      apiFetch("/units"),
    ]).then(([p,w,c,u])=>{ setProducts(p); setWarehouses(w); setCategories(c); setUnits(u); })
      .catch(()=>{}).finally(()=>setLoading(false));
  };
  useEffect(()=>{ loadAll(); },[]);

  const deleteProduct = async(id) => {
    if(!confirm("حذف هذا الصنف؟")) return;
    await apiFetch(`/products/${id}`,{method:"DELETE"}); loadAll();
  };
  const deleteWarehouse = async(id) => {
    if(!confirm("حذف هذا المخزن؟")) return;
    await apiFetch(`/warehouses/${id}`,{method:"DELETE"}); loadAll();
  };
  const deleteCat = async(id) => { await apiFetch(`/categories/${id}`,{method:"DELETE"}); loadAll(); };
  const deleteUnit = async(id) => { await apiFetch(`/units/${id}`,{method:"DELETE"}); loadAll(); };

  const saveWarehouse = async() => {
    await apiFetch("/warehouses",{method:"POST",body:whForm}); setWhForm({name:"",address:""}); setShowAddWarehouse(false); loadAll();
  };
  const saveCat = async() => {
    await apiFetch("/categories",{method:"POST",body:{name:catName}}); setCatName(""); setShowAddCat(false); loadAll();
  };
  const saveUnit = async() => {
    await apiFetch("/units",{method:"POST",body:{name:unitName}}); setUnitName(""); setShowAddUnit(false); loadAll();
  };

  const filtered = products.filter(p =>
    !search || p.name.includes(search) || p.code?.includes(search) || p.barcode?.includes(search)
  );

  const totalValue = filtered.reduce((s,p)=>s+(p.qty*p.cost_price),0);
  const totalSaleValue = filtered.reduce((s,p)=>s+(p.qty*p.sale_price),0);

  return (
    <div>
      <div className="tabs">
        <button className={`tab-btn${tab==="products"?" active":""}`} onClick={()=>setTab("products")}><i className="fas fa-boxes-stacked"></i> الأصناف</button>
        <button className={`tab-btn${tab==="warehouses"?" active":""}`} onClick={()=>setTab("warehouses")}><i className="fas fa-warehouse"></i> المخازن</button>
        <button className={`tab-btn${tab==="cats"?" active":""}`} onClick={()=>setTab("cats")}><i className="fas fa-tags"></i> التصنيفات والوحدات</button>
      </div>

      {/* ── PRODUCTS TAB ── */}
      {tab==="products" && (
        <>
          <div className="stat-grid" style={{gridTemplateColumns:"repeat(4,1fr)",marginBottom:16}}>
            <div className="stat-card blue"><div className="stat-label"><i className="fas fa-cubes"></i> عدد الأصناف</div><div className="stat-value">{filtered.length}</div></div>
            <div className="stat-card orange"><div className="stat-label"><i className="fas fa-triangle-exclamation"></i> تحت الحد الأدنى</div><div className="stat-value">{filtered.filter(p=>p.min_qty>0&&p.qty<=p.min_qty).length}</div></div>
            <div className="stat-card green"><div className="stat-label"><i className="fas fa-tag"></i> القيمة بسعر الشراء</div><div className="stat-value">{fmt(totalValue)}</div></div>
            <div className="stat-card purple"><div className="stat-label"><i className="fas fa-store"></i> القيمة بسعر البيع</div><div className="stat-value">{fmt(totalSaleValue)}</div></div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <input className="form-control" style={{width:260}} placeholder="بحث بالاسم أو الكود أو الباركود..." value={search} onChange={e=>setSearch(e.target.value)}/>
              <button className="btn btn-primary" onClick={()=>setShowAddProduct(true)}><i className="fas fa-plus"></i> إضافة صنف</button>
            </div>
            {loading ? <div className="empty-state"><div className="spinner" style={{margin:"0 auto"}}></div></div>
            : filtered.length===0 ? <div className="empty-state"><i className="fas fa-boxes-stacked"></i><p>لا توجد أصناف</p></div>
            : <div className="table-wrap">
                <table>
                  <thead><tr><th>الكود</th><th>الصنف</th><th>التصنيف</th><th>الوحدة</th><th>المخزن</th><th>الكمية</th><th>سعر الشراء</th><th>سعر البيع</th><th>إجراءات</th></tr></thead>
                  <tbody>
                    {filtered.map(p=>(
                      <tr key={p.id}>
                        <td className="text-muted text-sm">{p.code}</td>
                        <td className="font-bold">{p.name}</td>
                        <td>{p.category_name||"—"}</td>
                        <td>{p.unit_name||"—"}</td>
                        <td>{p.warehouse_name||"—"}</td>
                        <td>
                          <span className={`badge ${p.min_qty>0&&p.qty<=p.min_qty?"badge-danger":p.qty===0?"badge-warning":"badge-success"}`}>
                            {p.qty}
                          </span>
                        </td>
                        <td>{fmt(p.cost_price)}</td>
                        <td>{fmt(p.sale_price)}</td>
                        <td style={{display:"flex",gap:4}}>
                          <button className="btn-icon edit" onClick={()=>setEditProduct(p)}><i className="fas fa-pen"></i></button>
                          <button className="btn-icon delete" onClick={()=>deleteProduct(p.id)}><i className="fas fa-trash"></i></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>}
          </div>
        </>
      )}

      {/* ── WAREHOUSES TAB ── */}
      {tab==="warehouses" && (
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title"><i className="fas fa-warehouse"></i> المخازن</div>
            <button className="btn btn-primary" onClick={()=>setShowAddWarehouse(true)}><i className="fas fa-plus"></i> مخزن جديد</button>
          </div>
          {warehouses.length===0 ? <div className="empty-state"><i className="fas fa-warehouse"></i><p>لا توجد مخازن</p></div>
          : <div className="table-wrap">
              <table>
                <thead><tr><th>#</th><th>اسم المخزن</th><th>العنوان</th><th>عدد الأصناف</th><th>إجراءات</th></tr></thead>
                <tbody>
                  {warehouses.map(w=>(
                    <tr key={w.id}>
                      <td className="text-muted">{w.id}</td>
                      <td className="font-bold">{w.name}</td>
                      <td>{w.address||"—"}</td>
                      <td><span className="badge badge-sky">{products.filter(p=>p.warehouse_id===w.id).length}</span></td>
                      <td><button className="btn-icon delete" onClick={()=>deleteWarehouse(w.id)}><i className="fas fa-trash"></i></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
        </div>
      )}

      {/* ── CATEGORIES & UNITS TAB ── */}
      {tab==="cats" && (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div className="panel">
            <div className="panel-head">
              <div className="panel-title"><i className="fas fa-tags"></i> التصنيفات</div>
              <button className="btn btn-primary btn-sm" onClick={()=>setShowAddCat(true)}><i className="fas fa-plus"></i> إضافة</button>
            </div>
            {categories.length===0 ? <div className="empty-state" style={{padding:"20px 0"}}><p>لا توجد تصنيفات</p></div>
            : <div className="table-wrap">
                <table><thead><tr><th>التصنيف</th><th></th></tr></thead>
                  <tbody>{categories.map(c=>(
                    <tr key={c.id}><td>{c.name}</td>
                      <td><button className="btn-icon delete" onClick={()=>deleteCat(c.id)}><i className="fas fa-trash"></i></button></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>}
          </div>
          <div className="panel">
            <div className="panel-head">
              <div className="panel-title"><i className="fas fa-ruler"></i> الوحدات</div>
              <button className="btn btn-primary btn-sm" onClick={()=>setShowAddUnit(true)}><i className="fas fa-plus"></i> إضافة</button>
            </div>
            {units.length===0 ? <div className="empty-state" style={{padding:"20px 0"}}><p>لا توجد وحدات</p></div>
            : <div className="table-wrap">
                <table><thead><tr><th>الوحدة</th><th></th></tr></thead>
                  <tbody>{units.map(u=>(
                    <tr key={u.id}><td>{u.name}</td>
                      <td><button className="btn-icon delete" onClick={()=>deleteUnit(u.id)}><i className="fas fa-trash"></i></button></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>}
          </div>
        </div>
      )}

      {/* Modals */}
      {showAddProduct && <QuickProductModal onClose={()=>setShowAddProduct(false)} onSaved={()=>{loadAll();setShowAddProduct(false);}}/>}

      {editProduct && <EditProductModal product={editProduct} cats={categories} units={units} warehouses={warehouses}
        onClose={()=>setEditProduct(null)} onSaved={()=>{loadAll();setEditProduct(null);}}/>}

      {showAddWarehouse && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setShowAddWarehouse(false)}>
          <div className="modal" style={{maxWidth:400}}>
            <div className="modal-header"><h3><i className="fas fa-warehouse"></i> مخزن جديد</h3><button className="modal-close" onClick={()=>setShowAddWarehouse(false)}>×</button></div>
            <div className="modal-body">
              <div className="form-group"><label>اسم المخزن *</label><input className="form-control" value={whForm.name} onChange={e=>setWhForm(p=>({...p,name:e.target.value}))}/></div>
              <div className="form-group"><label>العنوان</label><input className="form-control" value={whForm.address} onChange={e=>setWhForm(p=>({...p,address:e.target.value}))}/></div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={()=>setShowAddWarehouse(false)}>إلغاء</button>
              <button className="btn btn-primary" onClick={saveWarehouse} disabled={!whForm.name}>حفظ</button>
            </div>
          </div>
        </div>
      )}

      {showAddCat && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setShowAddCat(false)}>
          <div className="modal" style={{maxWidth:360}}>
            <div className="modal-header"><h3>تصنيف جديد</h3><button className="modal-close" onClick={()=>setShowAddCat(false)}>×</button></div>
            <div className="modal-body"><div className="form-group"><label>الاسم *</label><input className="form-control" value={catName} onChange={e=>setCatName(e.target.value)}/></div></div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={()=>setShowAddCat(false)}>إلغاء</button>
              <button className="btn btn-primary" onClick={saveCat} disabled={!catName}>حفظ</button>
            </div>
          </div>
        </div>
      )}

      {showAddUnit && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setShowAddUnit(false)}>
          <div className="modal" style={{maxWidth:360}}>
            <div className="modal-header"><h3>وحدة جديدة</h3><button className="modal-close" onClick={()=>setShowAddUnit(false)}>×</button></div>
            <div className="modal-body"><div className="form-group"><label>الاسم *</label><input className="form-control" value={unitName} onChange={e=>setUnitName(e.target.value)}/></div></div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={()=>setShowAddUnit(false)}>إلغاء</button>
              <button className="btn btn-primary" onClick={saveUnit} disabled={!unitName}>حفظ</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EditProductModal({product, cats, units, warehouses, onClose, onSaved}) {
  const [form, setForm] = useState({...product});
  const [loading, setLoading] = useState(false);
  const set = f => e => setForm(p=>({...p,[f]:e.target.value}));
  const save = async() => {
    setLoading(true);
    try { await apiFetch(`/products/${product.id}`,{method:"PUT",body:form}); onSaved(); }
    catch(e){ alert(e.message); } finally { setLoading(false); }
  };
  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header"><h3><i className="fas fa-pen"></i> تعديل صنف</h3><button className="modal-close" onClick={onClose}>×</button></div>
        <div className="modal-body">
          <div className="form-row">
            <div className="form-group"><label>الاسم *</label><input className="form-control" value={form.name} onChange={set("name")}/></div>
            <div className="form-group"><label>الكود</label><input className="form-control" value={form.code||""} onChange={set("code")}/></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>التصنيف</label><select className="form-control" value={form.category_id||""} onChange={set("category_id")}><option value="">-- اختر --</option>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div className="form-group"><label>الوحدة</label><select className="form-control" value={form.unit_id||""} onChange={set("unit_id")}><option value="">-- اختر --</option>{units.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>سعر الشراء</label><input type="number" className="form-control" value={form.cost_price} onChange={set("cost_price")}/></div>
            <div className="form-group"><label>سعر البيع</label><input type="number" className="form-control" value={form.sale_price} onChange={set("sale_price")}/></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>حد التنبيه</label><input type="number" className="form-control" value={form.min_qty} onChange={set("min_qty")}/></div>
            <div className="form-group"><label>المخزن</label><select className="form-control" value={form.warehouse_id||""} onChange={set("warehouse_id")}><option value="">-- اختر --</option>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
          </div>
          <div className="form-group"><label>الباركود</label><input className="form-control" value={form.barcode||""} onChange={set("barcode")}/></div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={save} disabled={loading||!form.name}>{loading?"جاري الحفظ...":"حفظ التعديلات"}</button>
        </div>
      </div>
    </div>
  );
}
