const express = require("express");
const Database = require("better-sqlite3");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "engaz-erp-secret-2026";

// ── DB path: next to server.js in prod, or data/ in dev ──────────────────────
const DB_PATH = process.env.DB_PATH || path.join(__dirname, "engaz.db");
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

app.use(cors());
app.use(express.json({ limit: "10mb" }));

// ══════════════════════════════════════════════════════════════════════════════
//  SCHEMA
// ══════════════════════════════════════════════════════════════════════════════
db.exec(`
-- شركات (multi-tenant)
CREATE TABLE IF NOT EXISTS companies (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  code       TEXT UNIQUE NOT NULL,          -- 4-digit code
  name       TEXT NOT NULL,
  phone      TEXT,
  address    TEXT,
  email      TEXT,
  tax_number TEXT,
  logo       TEXT,                          -- base64
  currency   TEXT DEFAULT 'ج.م',
  invoice_prefix TEXT DEFAULT 'INV',
  purchase_prefix TEXT DEFAULT 'PUR',
  tax_rate   REAL DEFAULT 0,
  tax_enabled INTEGER DEFAULT 0,
  terms      TEXT,
  theme      TEXT DEFAULT 'light',
  created_at TEXT DEFAULT (datetime('now'))
);

-- مستخدمون
CREATE TABLE IF NOT EXISTS users (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  username   TEXT NOT NULL,
  password   TEXT NOT NULL,
  job_title  TEXT,
  phone      TEXT,
  role       TEXT DEFAULT 'user',          -- admin | user
  permissions TEXT DEFAULT '[]',           -- JSON array of modules
  active     INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(company_id, username)
);

-- عملاء وموردون
CREATE TABLE IF NOT EXISTS contacts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id   INTEGER NOT NULL REFERENCES companies(id),
  type         TEXT NOT NULL CHECK(type IN ('customer','supplier')),
  code         TEXT,
  name         TEXT NOT NULL,
  phone        TEXT,
  email        TEXT,
  address      TEXT,
  tax_number   TEXT,
  contact_type TEXT DEFAULT 'individual',  -- individual | company
  activity     TEXT,
  opening_balance REAL DEFAULT 0,
  balance      REAL DEFAULT 0,
  created_at   TEXT DEFAULT (datetime('now'))
);

-- مخازن
CREATE TABLE IF NOT EXISTS warehouses (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  name       TEXT NOT NULL,
  address    TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- تصنيفات المنتجات
CREATE TABLE IF NOT EXISTS categories (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  name       TEXT NOT NULL
);

-- وحدات
CREATE TABLE IF NOT EXISTS units (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  name       TEXT NOT NULL
);

-- أصناف
CREATE TABLE IF NOT EXISTS products (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id      INTEGER NOT NULL REFERENCES companies(id),
  code            TEXT,
  name            TEXT NOT NULL,
  category_id     INTEGER REFERENCES categories(id),
  unit_id         INTEGER REFERENCES units(id),
  supplier_id     INTEGER REFERENCES contacts(id),
  warehouse_id    INTEGER REFERENCES warehouses(id),
  cost_price      REAL DEFAULT 0,
  sale_price      REAL DEFAULT 0,
  opening_qty     REAL DEFAULT 0,
  qty             REAL DEFAULT 0,
  min_qty         REAL DEFAULT 0,          -- تنبيه نقص
  barcode         TEXT,
  created_at      TEXT DEFAULT (datetime('now'))
);

-- فواتير (مبيعات + مشتريات + مردودات)
CREATE TABLE IF NOT EXISTS invoices (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id    INTEGER NOT NULL REFERENCES companies(id),
  invoice_no    TEXT NOT NULL,
  type          TEXT NOT NULL CHECK(type IN ('sale','purchase','sale_return','purchase_return')),
  contact_id    INTEGER REFERENCES contacts(id),
  warehouse_id  INTEGER REFERENCES warehouses(id),
  date          TEXT DEFAULT (date('now')),
  subtotal      REAL DEFAULT 0,
  discount      REAL DEFAULT 0,
  tax_rate      REAL DEFAULT 0,
  tax_amount    REAL DEFAULT 0,
  total         REAL DEFAULT 0,
  paid          REAL DEFAULT 0,
  remaining     REAL DEFAULT 0,
  payment_method TEXT DEFAULT 'cash',     -- cash | partial | credit
  payment_account TEXT DEFAULT 'cash',    -- cash | bank | instapay | wallet
  notes         TEXT,
  user_id       INTEGER REFERENCES users(id),
  original_invoice_id INTEGER REFERENCES invoices(id),
  created_at    TEXT DEFAULT (datetime('now'))
);

-- بنود الفواتير
CREATE TABLE IF NOT EXISTS invoice_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id  INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  product_id  INTEGER REFERENCES products(id),
  name        TEXT NOT NULL,
  qty         REAL NOT NULL,
  price       REAL NOT NULL,
  cost        REAL DEFAULT 0,
  total       REAL NOT NULL
);

-- حركة الخزينة
CREATE TABLE IF NOT EXISTS treasury (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id),
  type        TEXT NOT NULL CHECK(type IN ('in','out')),
  category    TEXT,
  contact_id  INTEGER REFERENCES contacts(id),
  amount      REAL NOT NULL,
  account     TEXT DEFAULT 'cash',
  description TEXT,
  ref_no      TEXT,
  invoice_id  INTEGER REFERENCES invoices(id),
  user_id     INTEGER REFERENCES users(id),
  date        TEXT DEFAULT (date('now')),
  created_at  TEXT DEFAULT (datetime('now'))
);

-- سدادات (على الحسابات الآجلة)
CREATE TABLE IF NOT EXISTS payments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id),
  contact_id  INTEGER NOT NULL REFERENCES contacts(id),
  invoice_id  INTEGER REFERENCES invoices(id),
  type        TEXT NOT NULL CHECK(type IN ('collection','payment')),
  amount      REAL NOT NULL,
  account     TEXT DEFAULT 'cash',
  date        TEXT DEFAULT (date('now')),
  notes       TEXT,
  created_at  TEXT DEFAULT (datetime('now'))
);

-- رواتب
CREATE TABLE IF NOT EXISTS salaries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id),
  employee    TEXT NOT NULL,
  amount      REAL NOT NULL,
  account     TEXT DEFAULT 'cash',
  date        TEXT DEFAULT (date('now')),
  notes       TEXT
);

-- قيود يومية
CREATE TABLE IF NOT EXISTS journal_entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id),
  date        TEXT DEFAULT (date('now')),
  description TEXT,
  user_id     INTEGER REFERENCES users(id),
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS journal_lines (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id    INTEGER NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  account     TEXT NOT NULL,
  debit       REAL DEFAULT 0,
  credit      REAL DEFAULT 0
);

-- جلسات POS
CREATE TABLE IF NOT EXISTS pos_sessions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id),
  invoice_id  INTEGER NOT NULL REFERENCES invoices(id),
  contact_id  INTEGER REFERENCES contacts(id),
  total       REAL NOT NULL,
  paid        REAL NOT NULL,
  payment_account TEXT DEFAULT 'cash',
  date        TEXT DEFAULT (date('now')),
  user_id     INTEGER REFERENCES users(id)
);
`);

// ══════════════════════════════════════════════════════════════════════════════
//  AUTH MIDDLEWARE
// ══════════════════════════════════════════════════════════════════════════════
function auth(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "غير مصرح" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "جلسة منتهية" });
  }
}

// helper
const cid = (req) => req.user.company_id;

// ══════════════════════════════════════════════════════════════════════════════
//  AUTH ROUTES
// ══════════════════════════════════════════════════════════════════════════════

// تسجيل شركة جديدة
app.post("/api/register", (req, res) => {
  try {
    const { name, username, password } = req.body;
    if (!name || !username || !password)
      return res.status(400).json({ error: "جميع الحقول مطلوبة" });

    // توليد كود الشركة
    let code;
    do {
      code = String(Math.floor(1000 + Math.random() * 9000));
    } while (db.prepare("SELECT id FROM companies WHERE code=?").get(code));

    const comp = db
      .prepare("INSERT INTO companies (code, name) VALUES (?,?) RETURNING id,code")
      .get(code, name);

    const hash = bcrypt.hashSync(password, 10);
    db.prepare(
      "INSERT INTO users (company_id,username,password,role,permissions) VALUES (?,?,?,'admin','[\"all\"]')"
    ).run(comp.id, username, hash);

    // بيانات افتراضية
    db.prepare("INSERT INTO warehouses (company_id,name) VALUES (?,'المخزن الرئيسي')").run(comp.id);
    db.prepare("INSERT INTO categories (company_id,name) VALUES (?,'عام')").run(comp.id);
    ["قطعة", "كرتونة", "كيلو", "لتر", "متر"].forEach((u) =>
      db.prepare("INSERT INTO units (company_id,name) VALUES (?,?)").run(comp.id, u)
    );

    res.json({ code: comp.code, message: "تم التسجيل بنجاح" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// تسجيل الدخول
app.post("/api/login", (req, res) => {
  try {
    const { code, username, password } = req.body;
    const company = db.prepare("SELECT * FROM companies WHERE code=?").get(code);
    if (!company) return res.status(404).json({ error: "كود الشركة غير صحيح" });

    const user = db
      .prepare("SELECT * FROM users WHERE company_id=? AND username=? AND active=1")
      .get(company.id, username);
    if (!user || !bcrypt.compareSync(password, user.password))
      return res.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" });

    const token = jwt.sign(
      { id: user.id, company_id: company.id, role: user.role, username: user.username },
      JWT_SECRET,
      { expiresIn: "30d" }
    );

    res.json({
      token,
      user: { id: user.id, username: user.username, role: user.role, job_title: user.job_title, permissions: JSON.parse(user.permissions || "[]") },
      company: { id: company.id, name: company.name, code: company.code, currency: company.currency, logo: company.logo }
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ══════════════════════════════════════════════════════════════════════════════
//  COMPANY
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/company", auth, (req, res) => {
  res.json(db.prepare("SELECT * FROM companies WHERE id=?").get(cid(req)));
});

app.put("/api/company", auth, (req, res) => {
  const { name, phone, address, email, tax_number, logo, currency, invoice_prefix,
    purchase_prefix, tax_rate, tax_enabled, terms, theme } = req.body;
  db.prepare(`UPDATE companies SET name=?,phone=?,address=?,email=?,tax_number=?,logo=?,
    currency=?,invoice_prefix=?,purchase_prefix=?,tax_rate=?,tax_enabled=?,terms=?,theme=?
    WHERE id=?`).run(name, phone, address, email, tax_number, logo, currency,
    invoice_prefix, purchase_prefix, tax_rate, tax_enabled ? 1 : 0, terms, theme, cid(req));
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════════
//  USERS
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/users", auth, (req, res) => {
  res.json(db.prepare("SELECT id,username,job_title,phone,role,permissions,active FROM users WHERE company_id=?").all(cid(req)));
});

app.post("/api/users", auth, (req, res) => {
  const { username, password, job_title, phone, role, permissions } = req.body;
  const hash = bcrypt.hashSync(password, 10);
  const r = db.prepare("INSERT INTO users (company_id,username,password,job_title,phone,role,permissions) VALUES (?,?,?,?,?,?,?)")
    .run(cid(req), username, hash, job_title, phone, role || "user", JSON.stringify(permissions || []));
  res.json({ id: r.lastInsertRowid });
});

app.put("/api/users/:id", auth, (req, res) => {
  const { username, job_title, phone, role, permissions, active, password } = req.body;
  if (password) {
    db.prepare("UPDATE users SET password=? WHERE id=? AND company_id=?")
      .run(bcrypt.hashSync(password, 10), req.params.id, cid(req));
  }
  db.prepare("UPDATE users SET username=?,job_title=?,phone=?,role=?,permissions=?,active=? WHERE id=? AND company_id=?")
    .run(username, job_title, phone, role, JSON.stringify(permissions || []), active ? 1 : 0, req.params.id, cid(req));
  res.json({ ok: true });
});

app.delete("/api/users/:id", auth, (req, res) => {
  db.prepare("DELETE FROM users WHERE id=? AND company_id=?").run(req.params.id, cid(req));
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════════
//  CONTACTS (عملاء وموردون)
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/contacts", auth, (req, res) => {
  const { type } = req.query;
  let sql = "SELECT * FROM contacts WHERE company_id=?";
  const params = [cid(req)];
  if (type) { sql += " AND type=?"; params.push(type); }
  sql += " ORDER BY name";
  res.json(db.prepare(sql).all(...params));
});

app.post("/api/contacts", auth, (req, res) => {
  const { type, name, code, phone, email, address, tax_number, contact_type, activity, opening_balance } = req.body;
  const autoCode = code || `${type === "customer" ? "C" : "S"}${Date.now().toString().slice(-5)}`;
  const bal = parseFloat(opening_balance) || 0;
  const r = db.prepare(`INSERT INTO contacts (company_id,type,name,code,phone,email,address,tax_number,contact_type,activity,opening_balance,balance)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(cid(req), type, name, autoCode, phone, email, address, tax_number, contact_type || "individual", activity, bal, bal);
  res.json({ id: r.lastInsertRowid, code: autoCode });
});

app.put("/api/contacts/:id", auth, (req, res) => {
  const { name, code, phone, email, address, tax_number, contact_type, activity } = req.body;
  db.prepare("UPDATE contacts SET name=?,code=?,phone=?,email=?,address=?,tax_number=?,contact_type=?,activity=? WHERE id=? AND company_id=?")
    .run(name, code, phone, email, address, tax_number, contact_type, activity, req.params.id, cid(req));
  res.json({ ok: true });
});

app.delete("/api/contacts/:id", auth, (req, res) => {
  db.prepare("DELETE FROM contacts WHERE id=? AND company_id=?").run(req.params.id, cid(req));
  res.json({ ok: true });
});

// كشف حساب عميل/مورد
app.get("/api/contacts/:id/statement", auth, (req, res) => {
  const contact = db.prepare("SELECT * FROM contacts WHERE id=? AND company_id=?").get(req.params.id, cid(req));
  if (!contact) return res.status(404).json({ error: "غير موجود" });

  const invoices = db.prepare(`SELECT invoice_no as ref_no, date, total as amount, paid,
    remaining, type, payment_method FROM invoices WHERE contact_id=? AND company_id=? ORDER BY date,id`)
    .all(req.params.id, cid(req));

  const payments = db.prepare(`SELECT p.*, 'payment' as entry_type FROM payments p WHERE contact_id=? AND company_id=? ORDER BY date,id`)
    .all(req.params.id, cid(req));

  res.json({ contact, invoices, payments });
});

// ══════════════════════════════════════════════════════════════════════════════
//  WAREHOUSES
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/warehouses", auth, (req, res) => {
  res.json(db.prepare("SELECT * FROM warehouses WHERE company_id=? ORDER BY name").all(cid(req)));
});
app.post("/api/warehouses", auth, (req, res) => {
  const r = db.prepare("INSERT INTO warehouses (company_id,name,address) VALUES (?,?,?)").run(cid(req), req.body.name, req.body.address);
  res.json({ id: r.lastInsertRowid });
});
app.put("/api/warehouses/:id", auth, (req, res) => {
  db.prepare("UPDATE warehouses SET name=?,address=? WHERE id=? AND company_id=?").run(req.body.name, req.body.address, req.params.id, cid(req));
  res.json({ ok: true });
});
app.delete("/api/warehouses/:id", auth, (req, res) => {
  db.prepare("DELETE FROM warehouses WHERE id=? AND company_id=?").run(req.params.id, cid(req));
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════════
//  CATEGORIES & UNITS
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/categories", auth, (req, res) => res.json(db.prepare("SELECT * FROM categories WHERE company_id=?").all(cid(req))));
app.post("/api/categories", auth, (req, res) => {
  const r = db.prepare("INSERT INTO categories (company_id,name) VALUES (?,?)").run(cid(req), req.body.name);
  res.json({ id: r.lastInsertRowid });
});
app.delete("/api/categories/:id", auth, (req, res) => {
  db.prepare("DELETE FROM categories WHERE id=? AND company_id=?").run(req.params.id, cid(req));
  res.json({ ok: true });
});

app.get("/api/units", auth, (req, res) => res.json(db.prepare("SELECT * FROM units WHERE company_id=?").all(cid(req))));
app.post("/api/units", auth, (req, res) => {
  const r = db.prepare("INSERT INTO units (company_id,name) VALUES (?,?)").run(cid(req), req.body.name);
  res.json({ id: r.lastInsertRowid });
});
app.delete("/api/units/:id", auth, (req, res) => {
  db.prepare("DELETE FROM units WHERE id=? AND company_id=?").run(req.params.id, cid(req));
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════════
//  PRODUCTS
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/products", auth, (req, res) => {
  const { search, warehouse_id } = req.query;
  let sql = `SELECT p.*, c.name as category_name, u.name as unit_name, w.name as warehouse_name
    FROM products p
    LEFT JOIN categories c ON p.category_id=c.id
    LEFT JOIN units u ON p.unit_id=u.id
    LEFT JOIN warehouses w ON p.warehouse_id=w.id
    WHERE p.company_id=?`;
  const params = [cid(req)];
  if (search) { sql += " AND (p.name LIKE ? OR p.code LIKE ? OR p.barcode LIKE ?)"; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  if (warehouse_id) { sql += " AND p.warehouse_id=?"; params.push(warehouse_id); }
  sql += " ORDER BY p.name";
  res.json(db.prepare(sql).all(...params));
});

app.post("/api/products", auth, (req, res) => {
  const { code, name, category_id, unit_id, supplier_id, warehouse_id, cost_price, sale_price, opening_qty, min_qty, barcode } = req.body;
  const autoCode = code || `P${Date.now().toString().slice(-6)}`;
  const qty = parseFloat(opening_qty) || 0;
  const r = db.prepare(`INSERT INTO products (company_id,code,name,category_id,unit_id,supplier_id,warehouse_id,cost_price,sale_price,opening_qty,qty,min_qty,barcode)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(cid(req), autoCode, name, category_id, unit_id, supplier_id, warehouse_id,
      parseFloat(cost_price) || 0, parseFloat(sale_price) || 0, qty, qty,
      parseFloat(min_qty) || 0, barcode);
  res.json({ id: r.lastInsertRowid, code: autoCode });
});

app.put("/api/products/:id", auth, (req, res) => {
  const { code, name, category_id, unit_id, supplier_id, warehouse_id, cost_price, sale_price, min_qty, barcode } = req.body;
  db.prepare(`UPDATE products SET code=?,name=?,category_id=?,unit_id=?,supplier_id=?,warehouse_id=?,
    cost_price=?,sale_price=?,min_qty=?,barcode=? WHERE id=? AND company_id=?`)
    .run(code, name, category_id, unit_id, supplier_id, warehouse_id,
      parseFloat(cost_price) || 0, parseFloat(sale_price) || 0,
      parseFloat(min_qty) || 0, barcode, req.params.id, cid(req));
  res.json({ ok: true });
});

app.delete("/api/products/:id", auth, (req, res) => {
  db.prepare("DELETE FROM products WHERE id=? AND company_id=?").run(req.params.id, cid(req));
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════════
//  INVOICES
// ══════════════════════════════════════════════════════════════════════════════
function nextInvoiceNo(company_id, type) {
  const comp = db.prepare("SELECT invoice_prefix, purchase_prefix FROM companies WHERE id=?").get(company_id);
  const prefix = ["sale", "sale_return"].includes(type) ? (comp.invoice_prefix || "INV") : (comp.purchase_prefix || "PUR");
  const last = db.prepare("SELECT invoice_no FROM invoices WHERE company_id=? AND type=? ORDER BY id DESC LIMIT 1").get(company_id, type);
  if (!last) return `${prefix}-0001`;
  const num = parseInt(last.invoice_no.split("-").pop()) + 1;
  return `${prefix}-${String(num).padStart(4, "0")}`;
}

app.get("/api/invoices", auth, (req, res) => {
  const { type, contact_id, from, to } = req.query;
  let sql = `SELECT i.*, c.name as contact_name FROM invoices i LEFT JOIN contacts c ON i.contact_id=c.id WHERE i.company_id=?`;
  const params = [cid(req)];
  if (type) { sql += " AND i.type=?"; params.push(type); }
  if (contact_id) { sql += " AND i.contact_id=?"; params.push(contact_id); }
  if (from) { sql += " AND i.date>=?"; params.push(from); }
  if (to) { sql += " AND i.date<=?"; params.push(to); }
  sql += " ORDER BY i.id DESC";
  res.json(db.prepare(sql).all(...params));
});

app.get("/api/invoices/:id", auth, (req, res) => {
  const inv = db.prepare(`SELECT i.*, c.name as contact_name, c.phone as contact_phone
    FROM invoices i LEFT JOIN contacts c ON i.contact_id=c.id WHERE i.id=? AND i.company_id=?`)
    .get(req.params.id, cid(req));
  if (!inv) return res.status(404).json({ error: "غير موجود" });
  inv.items = db.prepare("SELECT * FROM invoice_items WHERE invoice_id=?").all(req.params.id);
  res.json(inv);
});

app.post("/api/invoices", auth, (req, res) => {
  const { type, contact_id, warehouse_id, date, items, discount, tax_rate, tax_enabled,
    payment_method, payment_account, notes, paid: paidInput } = req.body;

  const subtotal = items.reduce((s, it) => s + it.qty * it.price, 0);
  const discountAmt = parseFloat(discount) || 0;
  const taxRate = tax_enabled ? (parseFloat(tax_rate) || 0) : 0;
  const taxAmount = ((subtotal - discountAmt) * taxRate) / 100;
  const total = subtotal - discountAmt + taxAmount;

  let paid = 0;
  if (payment_method === "cash") paid = total;
  else if (payment_method === "partial") paid = parseFloat(paidInput) || 0;
  else paid = 0; // credit

  const remaining = total - paid;
  const invoice_no = nextInvoiceNo(cid(req), type);

  const tx = db.transaction(() => {
    const inv = db.prepare(`INSERT INTO invoices (company_id,invoice_no,type,contact_id,warehouse_id,date,
      subtotal,discount,tax_rate,tax_amount,total,paid,remaining,payment_method,payment_account,notes,user_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(cid(req), invoice_no, type, contact_id, warehouse_id, date || new Date().toISOString().slice(0, 10),
        subtotal, discountAmt, taxRate, taxAmount, total, paid, remaining, payment_method, payment_account, notes, req.user.id);
    const invoice_id = inv.lastInsertRowid;

    // بنود
    for (const it of items) {
      const product = it.product_id ? db.prepare("SELECT * FROM products WHERE id=?").get(it.product_id) : null;
      db.prepare("INSERT INTO invoice_items (invoice_id,product_id,name,qty,price,cost,total) VALUES (?,?,?,?,?,?,?)")
        .run(invoice_id, it.product_id, it.name, it.qty, it.price, it.cost || (product?.cost_price || 0), it.qty * it.price);

      // تحديث المخزون
      if (it.product_id) {
        const sign = ["sale", "purchase_return"].includes(type) ? -1 : 1; // مبيعات تنقص، مشتريات تزيد
        db.prepare("UPDATE products SET qty=qty+? WHERE id=?").run(sign * it.qty, it.product_id);
        if (type === "purchase") {
          db.prepare("UPDATE products SET cost_price=? WHERE id=?").run(it.price, it.product_id);
        }
      }
    }

    // تحديث رصيد العميل/المورد
    if (contact_id) {
      const isCustomer = ["sale", "purchase_return"].includes(type);
      const balanceDelta = isCustomer ? remaining : -remaining; // عميل مدين بالمتبقي، مورد دائن
      db.prepare("UPDATE contacts SET balance=balance+? WHERE id=?").run(balanceDelta, contact_id);
    }

    // خزينة
    if (paid > 0) {
      const direction = ["sale", "sale_return"].includes(type) ? "in" : "out";
      const desc = `${type === "sale" ? "إيراد فاتورة" : type === "purchase" ? "دفع فاتورة" : "مردود"} رقم ${invoice_no}`;
      db.prepare("INSERT INTO treasury (company_id,type,category,contact_id,amount,account,description,ref_no,invoice_id,user_id) VALUES (?,?,?,?,?,?,?,?,?,?)")
        .run(cid(req), direction, type, contact_id, paid, payment_account || "cash", desc, invoice_no, invoice_id, req.user.id);
    }

    return invoice_id;
  });

  try {
    const invoice_id = tx();
    res.json({ id: invoice_id, invoice_no });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/invoices/:id", auth, (req, res) => {
  const inv = db.prepare("SELECT * FROM invoices WHERE id=? AND company_id=?").get(req.params.id, cid(req));
  if (!inv) return res.status(404).json({ error: "غير موجود" });
  const items = db.prepare("SELECT * FROM invoice_items WHERE invoice_id=?").all(req.params.id);

  db.transaction(() => {
    // عكس المخزون
    for (const it of items) {
      if (it.product_id) {
        const sign = ["sale", "purchase_return"].includes(inv.type) ? 1 : -1;
        db.prepare("UPDATE products SET qty=qty+? WHERE id=?").run(sign * it.qty, it.product_id);
      }
    }
    // عكس الرصيد
    if (inv.contact_id) {
      const isCustomer = ["sale", "purchase_return"].includes(inv.type);
      const balanceDelta = isCustomer ? -inv.remaining : inv.remaining;
      db.prepare("UPDATE contacts SET balance=balance+? WHERE id=?").run(balanceDelta, inv.contact_id);
    }
    db.prepare("DELETE FROM treasury WHERE invoice_id=?").run(req.params.id);
    db.prepare("DELETE FROM invoices WHERE id=?").run(req.params.id);
  })();
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════════
//  PAYMENTS (سدادات على الحسابات)
// ══════════════════════════════════════════════════════════════════════════════
app.post("/api/payments", auth, (req, res) => {
  const { contact_id, invoice_id, type, amount, account, date, notes } = req.body;
  const amt = parseFloat(amount);
  if (isNaN(amt) || amt <= 0) return res.status(400).json({ error: "مبلغ غير صحيح" });

  db.transaction(() => {
    db.prepare("INSERT INTO payments (company_id,contact_id,invoice_id,type,amount,account,date,notes) VALUES (?,?,?,?,?,?,?,?)")
      .run(cid(req), contact_id, invoice_id, type, amt, account, date, notes);

    // تحديث رصيد الفاتورة إن وُجدت
    if (invoice_id) {
      db.prepare("UPDATE invoices SET paid=paid+?, remaining=remaining-? WHERE id=?").run(amt, amt, invoice_id);
    }

    // تحديث رصيد جهة الاتصال
    const delta = type === "collection" ? -amt : amt;
    db.prepare("UPDATE contacts SET balance=balance+? WHERE id=?").run(delta, contact_id);

    // خزينة
    const dir = type === "collection" ? "in" : "out";
    const contact = db.prepare("SELECT name FROM contacts WHERE id=?").get(contact_id);
    db.prepare("INSERT INTO treasury (company_id,type,category,contact_id,amount,account,description,user_id,date) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(cid(req), dir, type, contact_id, amt, account,
        `${type === "collection" ? "تحصيل من" : "سداد لـ"} ${contact?.name}`,
        req.user.id, date);
  })();

  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════════
//  TREASURY
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/treasury", auth, (req, res) => {
  const { from, to, type } = req.query;
  let sql = `SELECT t.*, c.name as contact_name FROM treasury t LEFT JOIN contacts c ON t.contact_id=c.id WHERE t.company_id=?`;
  const params = [cid(req)];
  if (type) { sql += " AND t.type=?"; params.push(type); }
  if (from) { sql += " AND t.date>=?"; params.push(from); }
  if (to) { sql += " AND t.date<=?"; params.push(to); }
  sql += " ORDER BY t.id DESC";
  const rows = db.prepare(sql).all(...params);
  const balance = db.prepare("SELECT COALESCE(SUM(CASE WHEN type='in' THEN amount ELSE -amount END),0) as bal FROM treasury WHERE company_id=?").get(cid(req));
  res.json({ rows, balance: balance.bal });
});

app.post("/api/treasury", auth, (req, res) => {
  const { type, category, contact_id, amount, account, description, date } = req.body;
  db.prepare("INSERT INTO treasury (company_id,type,category,contact_id,amount,account,description,user_id,date) VALUES (?,?,?,?,?,?,?,?,?)")
    .run(cid(req), type, category, contact_id, parseFloat(amount), account, description, req.user.id, date);
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════════
//  SALARIES
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/salaries", auth, (req, res) => {
  res.json(db.prepare("SELECT * FROM salaries WHERE company_id=? ORDER BY id DESC").all(cid(req)));
});
app.post("/api/salaries", auth, (req, res) => {
  const { employee, amount, account, date, notes } = req.body;
  const amt = parseFloat(amount);
  db.transaction(() => {
    db.prepare("INSERT INTO salaries (company_id,employee,amount,account,date,notes) VALUES (?,?,?,?,?,?)")
      .run(cid(req), employee, amt, account, date, notes);
    db.prepare("INSERT INTO treasury (company_id,type,category,amount,account,description,user_id,date) VALUES (?,?,?,?,?,?,?,?)")
      .run(cid(req), "out", "salary", amt, account, `راتب ${employee}`, req.user.id, date);
  })();
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════════
//  DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/dashboard", auth, (req, res) => {
  const id = cid(req);
  const today = new Date().toISOString().slice(0, 10);
  const week = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

  const sales = db.prepare("SELECT COALESCE(SUM(total),0) as v FROM invoices WHERE company_id=? AND type='sale'").get(id).v;
  const purchases = db.prepare("SELECT COALESCE(SUM(total),0) as v FROM invoices WHERE company_id=? AND type='purchase'").get(id).v;
  const treasury = db.prepare("SELECT COALESCE(SUM(CASE WHEN type='in' THEN amount ELSE -amount END),0) as v FROM treasury WHERE company_id=?").get(id).v;
  const expenses = db.prepare("SELECT COALESCE(SUM(amount),0) as v FROM treasury WHERE company_id=? AND type='out' AND category NOT IN ('purchase','payment')").get(id).v;
  const customers_debt = db.prepare("SELECT COALESCE(SUM(balance),0) as v FROM contacts WHERE company_id=? AND type='customer' AND balance>0").get(id).v;
  const suppliers_debt = db.prepare("SELECT COALESCE(SUM(ABS(balance)),0) as v FROM contacts WHERE company_id=? AND type='supplier' AND balance<0").get(id).v;
  const salaries = db.prepare("SELECT COALESCE(SUM(amount),0) as v FROM salaries WHERE company_id=?").get(id).v;

  // مبيعات آخر 7 أيام
  const salesChart = db.prepare(`SELECT date, COALESCE(SUM(total),0) as total FROM invoices
    WHERE company_id=? AND type='sale' AND date>=? GROUP BY date ORDER BY date`).all(id, week);

  // آخر العمليات
  const recentOps = db.prepare(`SELECT t.date, t.description as label, t.amount, t.type FROM treasury t
    WHERE t.company_id=? ORDER BY t.id DESC LIMIT 10`).all(id);

  // تنبيهات المخزون
  const lowStock = db.prepare("SELECT name, qty, min_qty FROM products WHERE company_id=? AND qty<=min_qty AND min_qty>0").all(id);

  res.json({ sales, purchases, treasury, expenses, customers_debt, suppliers_debt, salaries, salesChart, recentOps, lowStock,
    profit: sales - purchases - expenses - salaries });
});

// ══════════════════════════════════════════════════════════════════════════════
//  REPORTS
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/reports/income", auth, (req, res) => {
  const { from, to } = req.query;
  const id = cid(req);
  let where = "company_id=?";
  const p = [id];
  if (from) { where += " AND date>=?"; p.push(from); }
  if (to) { where += " AND date<=?"; p.push(to); }

  const salesRev = db.prepare(`SELECT COALESCE(SUM(total),0) as v FROM invoices WHERE ${where} AND type='sale'`).get(...p).v;
  const purchasesTotal = db.prepare(`SELECT COALESCE(SUM(total),0) as v FROM invoices WHERE ${where} AND type='purchase'`).get(...p).v;
  const saleReturns = db.prepare(`SELECT COALESCE(SUM(total),0) as v FROM invoices WHERE ${where} AND type='sale_return'`).get(...p).v;
  const purchaseReturns = db.prepare(`SELECT COALESCE(SUM(total),0) as v FROM invoices WHERE ${where} AND type='purchase_return'`).get(...p).v;
  const expensesTotal = db.prepare(`SELECT COALESCE(SUM(amount),0) as v FROM treasury WHERE ${where} AND type='out' AND category NOT IN ('purchase','payment','salary')`).get(...p).v;
  const salaryCost = db.prepare(`SELECT COALESCE(SUM(amount),0) as v FROM salaries WHERE ${where.replace('company_id=?', 'company_id=?')}`).get(...p).v;

  const netSales = salesRev - saleReturns;
  const cogs = purchasesTotal - purchaseReturns;
  const grossProfit = netSales - cogs;
  const netProfit = grossProfit - expensesTotal - salaryCost;

  res.json({ salesRev, saleReturns, netSales, cogs, grossProfit, expensesTotal, salaryCost, netProfit });
});

app.get("/api/reports/customers", auth, (req, res) => {
  res.json(db.prepare(`SELECT c.*, 
    COALESCE((SELECT SUM(total) FROM invoices WHERE contact_id=c.id AND type='sale'),0) as total_sales,
    COALESCE((SELECT SUM(paid) FROM invoices WHERE contact_id=c.id AND type='sale'),0) as total_paid
    FROM contacts c WHERE c.company_id=? AND c.type='customer' ORDER BY c.balance DESC`).all(cid(req)));
});

app.get("/api/reports/suppliers", auth, (req, res) => {
  res.json(db.prepare(`SELECT c.*,
    COALESCE((SELECT SUM(total) FROM invoices WHERE contact_id=c.id AND type='purchase'),0) as total_purchases,
    COALESCE((SELECT SUM(paid) FROM invoices WHERE contact_id=c.id AND type='purchase'),0) as total_paid
    FROM contacts c WHERE c.company_id=? AND c.type='supplier' ORDER BY c.balance`).all(cid(req)));
});

app.get("/api/reports/inventory", auth, (req, res) => {
  res.json(db.prepare(`SELECT p.*, c.name as category_name, u.name as unit_name, w.name as warehouse_name,
    p.qty * p.cost_price as total_cost_value, p.qty * p.sale_price as total_sale_value
    FROM products p
    LEFT JOIN categories c ON p.category_id=c.id
    LEFT JOIN units u ON p.unit_id=u.id
    LEFT JOIN warehouses w ON p.warehouse_id=w.id
    WHERE p.company_id=? ORDER BY p.name`).all(cid(req)));
});

app.get("/api/reports/top-products", auth, (req, res) => {
  const { type = "sale", from, to } = req.query;
  let where = "i.company_id=? AND i.type=?";
  const p = [cid(req), type];
  if (from) { where += " AND i.date>=?"; p.push(from); }
  if (to) { where += " AND i.date<=?"; p.push(to); }
  res.json(db.prepare(`SELECT ii.name, SUM(ii.qty) as total_qty, SUM(ii.total) as total_amount
    FROM invoice_items ii JOIN invoices i ON ii.invoice_id=i.id
    WHERE ${where} GROUP BY ii.name ORDER BY total_amount DESC LIMIT 20`).all(...p));
});

// ══════════════════════════════════════════════════════════════════════════════
//  BACKUP
// ══════════════════════════════════════════════════════════════════════════════
app.get("/api/backup", auth, (req, res) => {
  const id = cid(req);
  const backup = {
    version: 1,
    exported_at: new Date().toISOString(),
    company: db.prepare("SELECT * FROM companies WHERE id=?").get(id),
    users: db.prepare("SELECT * FROM users WHERE company_id=?").all(id),
    contacts: db.prepare("SELECT * FROM contacts WHERE company_id=?").all(id),
    warehouses: db.prepare("SELECT * FROM warehouses WHERE company_id=?").all(id),
    categories: db.prepare("SELECT * FROM categories WHERE company_id=?").all(id),
    units: db.prepare("SELECT * FROM units WHERE company_id=?").all(id),
    products: db.prepare("SELECT * FROM products WHERE company_id=?").all(id),
    invoices: db.prepare("SELECT * FROM invoices WHERE company_id=?").all(id),
    invoice_items: db.prepare("SELECT ii.* FROM invoice_items ii JOIN invoices i ON ii.invoice_id=i.id WHERE i.company_id=?").all(id),
    treasury: db.prepare("SELECT * FROM treasury WHERE company_id=?").all(id),
    payments: db.prepare("SELECT * FROM payments WHERE company_id=?").all(id),
    salaries: db.prepare("SELECT * FROM salaries WHERE company_id=?").all(id),
  };
  res.setHeader("Content-Disposition", `attachment; filename="engaz-backup-${id}-${Date.now()}.json"`);
  res.json(backup);
});

// ══════════════════════════════════════════════════════════════════════════════
//  STATIC (production build)
// ══════════════════════════════════════════════════════════════════════════════
const path = require('path');

// 1. خليه يقرأ الملفات اللي حصل لها Build
app.use(express.static(path.join(__dirname, 'dist')));

// 2. أي مسار مجهول يبعته لـ index.html بتاع React
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => console.log(`✅ Engaz ERP Server running on port ${PORT}`));
module.exports = app;
