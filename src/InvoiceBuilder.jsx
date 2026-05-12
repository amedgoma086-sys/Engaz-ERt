import { useState, useEffect, useRef } from "react";
import { apiFetch } from "./App";

function fmt(n) { return Number(n || 0).toLocaleString("ar-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

// ── Contact picker ────────────────────────────────────────────────────────────
export function ContactPicker({ type, value, onChange, onCreateNew }) {
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    apiFetch(`/contacts?type=${type}`).then(setContacts).catch(() => {});
  }, [type]);

  const filtered = contacts.filter(c =>
    c.name.includes(search) || c.phone?.includes(search) || c.code?.includes(search)
  );

  return (
    <div className="form-group">
      <label>{type === "customer" ? "العميل" : "المورد"}</label>
      <div style={{ display: "flex", gap: 8 }}>
        <select className="form-control" value={value} onChange={e => onChange(e.target.value)}>
          <option value="">-- اختر {type === "customer" ? "عميل" : "مورد"} --</option>
          {contacts.map(c => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
        </select>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCreateNew}>
          <i className="fas fa-plus"></i> جديد
        </button>
      </div>
    </div>
  );
}

// ── Product search ────────────────────────────────────────────────────────────
function ProductSearch({ onSelect, onAddNew }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [show, setShow] = useState(false);
  const ref = useRef();

  useEffect(() => {
    if (!q) { setResults([]); return; }
    const t = setTimeout(() => {
      apiFetch(`/products?search=${encodeURIComponent(q)}`).then(setResults).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setShow(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          className="form-control"
          placeholder="ابحث عن صنف بالاسم أو الكود..."
          value={q}
          onChange={e => { setQ(e.target.value); setShow(true); }}
          onFocus={() => setShow(true)}
        />
        {onAddNew && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onAddNew}>
            <i className="fas fa-plus"></i> صنف جديد
          </button>
        )}
      </div>
      {show && results.length > 0 && (
        <div className="search-dropdown">
          {results.map(p => (
            <div key={p.id} className="search-dropdown-item" onMouseDown={() => { onSelect(p); setQ(""); setResults([]); setShow(false); }}>
              <span>{p.name} <span className="text-muted text-sm">({p.code})</span></span>
              <span className="text-sky">{fmt(p.sale_price)} | كمية: {p.qty}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Invoice Builder ───────────────────────────────────────────────────────────
export function InvoiceBuilder({ type, onSaved, onClose, company }) {
  const isSale = ["sale", "sale_return"].includes(type);
  const isReturn = ["sale_return", "purchase_return"].includes(type);

  const [items, setItems] = useState([]);
  const [contactId, setContactId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [warehouses, setWarehouses] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [discount, setDiscount] = useState(0);
  const [taxEnabled, setTaxEnabled] = useState(company?.tax_enabled || false);
  const [taxRate, setTaxRate] = useState(company?.tax_rate || 15);
  const [payMethod, setPayMethod] = useState("cash");
  const [payAccount, setPayAccount] = useState("cash");
  const [partialPaid, setPartialPaid] = useState(0);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);

  useEffect(() => {
    apiFetch("/warehouses").then(ws => { setWarehouses(ws); if (ws[0]) setWarehouseId(ws[0].id); }).catch(() => {});
  }, []);

  const addItem = (product) => {
    const existing = items.findIndex(it => it.product_id === product.id);
    if (existing >= 0) {
      const updated = [...items];
      updated[existing].qty += 1;
      updated[existing].total = updated[existing].qty * updated[existing].price;
      setItems(updated);
    } else {
      setItems(prev => [...prev, {
        product_id: product.id,
        name: product.name,
        qty: 1,
        price: isSale ? product.sale_price : product.cost_price,
        cost: product.cost_price,
        total: isSale ? product.sale_price : product.cost_price,
      }]);
    }
  };

  const updateItem = (i, field, val) => {
    const updated = [...items];
    updated[i][field] = parseFloat(val) || 0;
    updated[i].total = updated[i].qty * updated[i].price;
    setItems(updated);
  };

  const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i));

  const subtotal = items.reduce((s, it) => s + it.total, 0);
  const discountAmt = parseFloat(discount) || 0;
  const taxAmt = taxEnabled ? ((subtotal - discountAmt) * parseFloat(taxRate)) / 100 : 0;
  const total = subtotal - discountAmt + taxAmt;
  const paid = payMethod === "cash" ? total : payMethod === "partial" ? parseFloat(partialPaid) || 0 : 0;
  const remaining = total - paid;

  const handleSave = async () => {
    if (items.length === 0) return alert("أضف صنفاً واحداً على الأقل");
    setLoading(true);
    try {
      const data = await apiFetch("/invoices", {
        method: "POST",
        body: { type, contact_id: contactId || null, warehouse_id: warehouseId || null, date,
          items, discount: discountAmt, tax_rate: taxRate, tax_enabled: taxEnabled,
          payment_method: payMethod, payment_account: payAccount, paid: partialPaid, notes }
      });
      alert(`✅ تم الحفظ — رقم الفاتورة: ${data.invoice_no}`);
      if (onSaved) onSaved(data);
      if (onClose) onClose();
    } catch (e) {
      alert("❌ " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => window.print();

  return (
    <div className="invoice-builder">
      {/* Header row */}
      <div className="invoice-header-row">
        <div className="form-group">
          <label>التاريخ</label>
          <input type="date" className="form-control" value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <div className="form-group">
          <label>المخزن</label>
          <select className="form-control" value={warehouseId} onChange={e => setWarehouseId(e.target.value)}>
            {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
        <ContactPicker
          type={isSale ? "customer" : "supplier"}
          value={contactId}
          onChange={setContactId}
          onCreateNew={() => setShowContactModal(true)}
        />
      </div>

      {/* Product search */}
      <div>
        <div className="mb-8" style={{ fontWeight: 700, fontSize: 13, color: "var(--text-2)" }}>
          <i className="fas fa-search"></i> ابحث عن صنف لإضافته
        </div>
        <ProductSearch onSelect={addItem} onAddNew={!isSale ? () => setShowProductModal(true) : null} />
      </div>

      {/* Items table */}
      <div className="invoice-items-table">
        <table>
          <thead>
            <tr>
              <th style={{ width: 40 }}>#</th>
              <th>الصنف</th>
              <th style={{ width: 100 }}>الكمية</th>
              <th style={{ width: 120 }}>السعر</th>
              <th style={{ width: 120 }}>الإجمالي</th>
              <th style={{ width: 50 }}></th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={6} className="empty-state" style={{ padding: "30px 0" }}>
                <i className="fas fa-box-open"></i>
                <p>ابحث عن الأصناف لإضافتها</p>
              </td></tr>
            ) : items.map((it, i) => (
              <tr key={i}>
                <td className="text-muted text-sm">{i + 1}</td>
                <td>{it.name}</td>
                <td><input type="number" value={it.qty} min="0.01" step="any" onChange={e => updateItem(i, "qty", e.target.value)} /></td>
                <td><input type="number" value={it.price} min="0" step="any" onChange={e => updateItem(i, "price", e.target.value)} /></td>
                <td className="font-bold text-sky">{fmt(it.total)}</td>
                <td><button className="btn-icon delete" onClick={() => removeItem(i)}><i className="fas fa-xmark"></i></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals + Payment */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div className="invoice-totals">
          <div className="total-row"><span>المجموع الجزئي</span><span>{fmt(subtotal)}</span></div>
          <div className="total-row">
            <span>الخصم</span>
            <input type="number" className="form-control" style={{ width: 100, padding: "4px 8px" }} value={discount} min={0} onChange={e => setDiscount(e.target.value)} />
          </div>
          <div className="total-row">
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={taxEnabled} onChange={e => setTaxEnabled(e.target.checked)} />
              الضريبة %
              {taxEnabled && <input type="number" style={{ width: 60, padding: "2px 6px", border: "1px solid var(--border)", borderRadius: 4 }} value={taxRate} onChange={e => setTaxRate(e.target.value)} />}
            </span>
            <span>{fmt(taxAmt)}</span>
          </div>
          <hr style={{ gridColumn: "1/-1", borderColor: "var(--border)" }} />
          <div className="total-row grand-total" style={{ gridColumn: "1/-1" }}>
            <span style={{ fontWeight: 800 }}>الإجمالي النهائي</span>
            <span style={{ fontSize: 20, fontWeight: 900, color: "var(--sky)" }}>{fmt(total)}</span>
          </div>
        </div>

        <div className="payment-section">
          <p style={{ fontWeight: 800, marginBottom: 10, fontSize: 14 }}>
            <i className="fas fa-money-bill-wave"></i> طريقة السداد
          </p>
          <div className="payment-methods">
            {[["cash", "نقداً", "fa-money-bill"], ["partial", "جزئي", "fa-sliders"], ["credit", "آجل", "fa-clock"]].map(([v, l, ic]) => (
              <button key={v} className={`pay-btn${payMethod === v ? " active" : ""}`} onClick={() => setPayMethod(v)}>
                <i className={`fas ${ic}`}></i> {l}
              </button>
            ))}
          </div>

          {payMethod === "partial" && (
            <div className="form-group" style={{ marginTop: 12 }}>
              <label>المبلغ المدفوع</label>
              <input type="number" className="form-control" value={partialPaid} min={0} max={total} onChange={e => setPartialPaid(e.target.value)} />
              <p className="text-muted text-sm" style={{ marginTop: 4 }}>المتبقي (آجل): {fmt(remaining)}</p>
            </div>
          )}

          <div className="form-group" style={{ marginTop: 12 }}>
            <label>حساب الدفع</label>
            <select className="form-control" value={payAccount} onChange={e => setPayAccount(e.target.value)}>
              <option value="cash">نقدي (الخزينة)</option>
              <option value="bank">تحويل بنكي</option>
              <option value="instapay">إنستاباي</option>
              <option value="wallet">محفظة إلكترونية</option>
            </select>
          </div>

          <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
            <div style={{ flex: 1, background: "white", borderRadius: 8, padding: "8px 12px", fontSize: 12 }}>
              <p className="text-muted">مدفوع</p>
              <p className="font-bold text-success">{fmt(paid)}</p>
            </div>
            <div style={{ flex: 1, background: "white", borderRadius: 8, padding: "8px 12px", fontSize: 12 }}>
              <p className="text-muted">متبقي</p>
              <p className="font-bold text-danger">{fmt(remaining)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="form-group">
        <label>ملاحظات (اختياري)</label>
        <textarea className="form-control" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="أي ملاحظات على الفاتورة..." />
      </div>

      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <button className="btn btn-secondary no-print" onClick={onClose}><i className="fas fa-xmark"></i> إلغاء</button>
        <button className="btn btn-secondary no-print" onClick={handlePrint}><i className="fas fa-print"></i> طباعة</button>
        <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
          {loading ? <><i className="fas fa-spinner fa-spin"></i> جاري الحفظ...</> : <><i className="fas fa-floppy-disk"></i> حفظ الفاتورة</>}
        </button>
      </div>

      {/* Contact Modal */}
      {showContactModal && (
        <QuickContactModal type={isSale ? "customer" : "supplier"} onClose={() => setShowContactModal(false)}
          onSaved={(c) => { setContactId(c.id); setShowContactModal(false); }} />
      )}

      {/* Product Modal */}
      {showProductModal && (
        <QuickProductModal onClose={() => setShowProductModal(false)}
          onSaved={(p) => { addItem(p); setShowProductModal(false); }} />
      )}
    </div>
  );
}

// ── Quick Contact Modal ───────────────────────────────────────────────────────
export function QuickContactModal({ type, onClose, onSaved }) {
  const [form, setForm] = useState({ type, name: "", phone: "", email: "", address: "", opening_balance: 0 });
  const [loading, setLoading] = useState(false);
  const set = (f) => (e) => setForm(p => ({ ...p, [f]: e.target.value }));
  const save = async () => {
    setLoading(true);
    try { const r = await apiFetch("/contacts", { method: "POST", body: form }); onSaved({ ...form, id: r.id }); }
    catch (e) { alert(e.message); }
    finally { setLoading(false); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3><i className={`fas ${type === "customer" ? "fa-user-plus" : "fa-truck"}`}></i> {type === "customer" ? "عميل" : "مورد"} جديد</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="form-row">
            <div className="form-group"><label>الاسم *</label><input className="form-control" value={form.name} onChange={set("name")} /></div>
            <div className="form-group"><label>رقم الهاتف</label><input className="form-control" value={form.phone} onChange={set("phone")} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>البريد الإلكتروني</label><input className="form-control" value={form.email} onChange={set("email")} /></div>
            <div className="form-group"><label>العنوان</label><input className="form-control" value={form.address} onChange={set("address")} /></div>
          </div>
          <div className="form-group"><label>الرصيد الافتتاحي</label><input type="number" className="form-control" value={form.opening_balance} onChange={set("opening_balance")} /></div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={save} disabled={loading || !form.name}>
            {loading ? "جاري الحفظ..." : "حفظ"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Quick Product Modal ───────────────────────────────────────────────────────
export function QuickProductModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: "", cost_price: 0, sale_price: 0, opening_qty: 0, min_qty: 0 });
  const [cats, setCats] = useState([]); const [units, setUnits] = useState([]); const [whs, setWhs] = useState([]);
  const [loading, setLoading] = useState(false);
  const set = (f) => (e) => setForm(p => ({ ...p, [f]: e.target.value }));

  useEffect(() => {
    apiFetch("/categories").then(setCats).catch(() => {});
    apiFetch("/units").then(setUnits).catch(() => {});
    apiFetch("/warehouses").then(setWhs).catch(() => {});
  }, []);

  const save = async () => {
    setLoading(true);
    try { const r = await apiFetch("/products", { method: "POST", body: form }); onSaved({ ...form, id: r.id, code: r.code }); }
    catch (e) { alert(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3><i className="fas fa-box-open"></i> إضافة صنف جديد</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="form-row">
            <div className="form-group"><label>اسم الصنف *</label><input className="form-control" value={form.name} onChange={set("name")} /></div>
            <div className="form-group"><label>الكود (اختياري)</label><input className="form-control" value={form.code || ""} onChange={set("code")} placeholder="يُولَّد تلقائياً" /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>التصنيف</label>
              <select className="form-control" value={form.category_id || ""} onChange={set("category_id")}>
                <option value="">-- اختر --</option>
                {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group"><label>الوحدة</label>
              <select className="form-control" value={form.unit_id || ""} onChange={set("unit_id")}>
                <option value="">-- اختر --</option>
                {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>سعر الشراء</label><input type="number" className="form-control" value={form.cost_price} onChange={set("cost_price")} /></div>
            <div className="form-group"><label>سعر البيع</label><input type="number" className="form-control" value={form.sale_price} onChange={set("sale_price")} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>الكمية الافتتاحية</label><input type="number" className="form-control" value={form.opening_qty} onChange={set("opening_qty")} /></div>
            <div className="form-group"><label>حد التنبيه (أدنى كمية)</label><input type="number" className="form-control" value={form.min_qty} onChange={set("min_qty")} /></div>
          </div>
          <div className="form-group"><label>المخزن</label>
            <select className="form-control" value={form.warehouse_id || ""} onChange={set("warehouse_id")}>
              {whs.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={save} disabled={loading || !form.name}>
            {loading ? "جاري الحفظ..." : "حفظ الصنف"}
          </button>
        </div>
      </div>
    </div>
  );
}
