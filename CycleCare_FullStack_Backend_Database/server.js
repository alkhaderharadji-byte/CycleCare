const express = require("express");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || "change-this-development-secret-before-deployment";
const dbDir = path.join(__dirname, "data");
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir);
const db = new Database(path.join(dbDir, "cyclecare.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','customer')),
 phone TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS jobs (
 id INTEGER PRIMARY KEY AUTOINCREMENT, job_code TEXT NOT NULL UNIQUE,
 user_id INTEGER NOT NULL REFERENCES users(id), bike TEXT NOT NULL, issue TEXT NOT NULL,
 phone TEXT NOT NULL, dropoff_date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Pending',
 estimated_cost REAL DEFAULT 0, admin_note TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS parts (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, sku TEXT NOT NULL UNIQUE,
 quantity INTEGER NOT NULL DEFAULT 0, unit_price REAL NOT NULL DEFAULT 0,
 minimum_stock INTEGER NOT NULL DEFAULT 5
);
`);
const count = db.prepare("SELECT COUNT(*) n FROM users").get().n;
if (!count) {
 const ins=db.prepare("INSERT INTO users(name,email,password_hash,role,phone) VALUES(?,?,?,?,?)");
 ins.run("CycleCare Administrator","admin@cyclecare.com",bcrypt.hashSync("admin123",10),"admin","");
 ins.run("Demo Customer","customer@cyclecare.com",bcrypt.hashSync("user123",10),"customer","09123456789");
 const part=db.prepare("INSERT INTO parts(name,sku,quantity,unit_price,minimum_stock) VALUES(?,?,?,?,?)");
 part.run("Inner Tube 29 inch","TUB-029",3,180,5);
 part.run("Disc Brake Pads","BRK-014",12,250,4);
 part.run("Bike Chain 8 Speed","CHN-008",2,420,4);
}
app.use(express.json({limit:"1mb"}));
app.use(express.static(path.join(__dirname,"public")));
function auth(req,res,next){
 const h=req.headers.authorization||"";
 try { if(!h.startsWith("Bearer ")) throw Error(); req.user=jwt.verify(h.slice(7),SECRET); next(); }
 catch { return res.status(401).json({error:"Please sign in again."}); }
}
function admin(req,res,next){ if(req.user.role!=="admin") return res.status(403).json({error:"Administrator access required."}); next(); }
const safeUser=u=>({id:u.id,name:u.name,email:u.email,role:u.role,phone:u.phone||""});

app.post("/api/auth/register",(req,res)=>{
 const {name,email,password}=req.body||{};
 if(!name||!email||!password||String(password).length<6) return res.status(400).json({error:"Enter your name, email, and a password with at least 6 characters."});
 try {
  const info=db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'customer')").run(String(name).trim(),String(email).trim().toLowerCase(),bcrypt.hashSync(String(password),10));
  const user=db.prepare("SELECT * FROM users WHERE id=?").get(info.lastInsertRowid);
  const token=jwt.sign({id:user.id,role:user.role,name:user.name,email:user.email},SECRET,{expiresIn:"12h"});
  res.status(201).json({token,user:safeUser(user)});
 } catch(e){res.status(409).json({error:"That email address is already registered."});}
});
app.post("/api/auth/login",(req,res)=>{
 const {email,password}=req.body||{};
 const user=db.prepare("SELECT * FROM users WHERE email=?").get(String(email||"").trim().toLowerCase());
 if(!user||!bcrypt.compareSync(String(password||""),user.password_hash)) return res.status(401).json({error:"Incorrect email or password."});
 const token=jwt.sign({id:user.id,role:user.role,name:user.name,email:user.email},SECRET,{expiresIn:"12h"});
 res.json({token,user:safeUser(user)});
});
app.get("/api/me",auth,(req,res)=>{const u=db.prepare("SELECT * FROM users WHERE id=?").get(req.user.id);res.json({user:safeUser(u)});});

app.get("/api/dashboard",auth,admin,(req,res)=>{
 const active=db.prepare("SELECT COUNT(*) n FROM jobs WHERE status NOT IN ('Completed','Ready for Pickup','Rejected')").get().n;
 const ready=db.prepare("SELECT COUNT(*) n FROM jobs WHERE status='Ready for Pickup'").get().n;
 const customers=db.prepare("SELECT COUNT(*) n FROM users WHERE role='customer'").get().n;
 const low=db.prepare("SELECT COUNT(*) n FROM parts WHERE quantity<=minimum_stock").get().n;
 res.json({active,ready,customers,low});
});
app.get("/api/jobs",auth,(req,res)=>{
 const rows=req.user.role==="admin"
 ? db.prepare("SELECT jobs.*,users.name AS customer_name,users.email FROM jobs JOIN users ON users.id=jobs.user_id ORDER BY jobs.id DESC").all()
 : db.prepare("SELECT * FROM jobs WHERE user_id=? ORDER BY id DESC").all(req.user.id);
 res.json(rows);
});
app.post("/api/jobs",auth,(req,res)=>{
 const {bike,issue,phone,dropoffDate}=req.body||{};
 if(!bike||!issue||!phone||!dropoffDate) return res.status(400).json({error:"Please complete all repair request fields."});
 const code="CC-"+Date.now().toString().slice(-8);
 const info=db.prepare("INSERT INTO jobs(job_code,user_id,bike,issue,phone,dropoff_date) VALUES(?,?,?,?,?,?)")
 .run(code,req.user.id,String(bike).trim(),String(issue).trim(),String(phone).trim(),String(dropoffDate));
 res.status(201).json(db.prepare("SELECT * FROM jobs WHERE id=?").get(info.lastInsertRowid));
});
app.patch("/api/jobs/:id",auth,admin,(req,res)=>{
 const {status,estimatedCost,adminNote}=req.body||{};
 const allowed=["Pending","Received","In Progress","Ready for Pickup","Completed","Rejected"];
 if(status!==undefined&&!allowed.includes(status)) return res.status(400).json({error:"Invalid repair status."});
 if(status===undefined&&estimatedCost===undefined&&adminNote===undefined) return res.status(400).json({error:"No changes supplied."});
 const job=db.prepare("SELECT * FROM jobs WHERE id=?").get(req.params.id);
 if(!job)return res.status(404).json({error:"Repair job not found."});
 db.prepare("UPDATE jobs SET status=?,estimated_cost=?,admin_note=? WHERE id=?")
 .run(status??job.status,estimatedCost===undefined?job.estimated_cost:Math.max(0,Number(estimatedCost)||0),adminNote??job.admin_note,job.id);
 res.json(db.prepare("SELECT * FROM jobs WHERE id=?").get(job.id));
});
app.get("/api/customers",auth,admin,(req,res)=>res.json(db.prepare("SELECT u.id,u.name,u.email,u.phone,COUNT(j.id) AS repair_count FROM users u LEFT JOIN jobs j ON j.user_id=u.id WHERE u.role='customer' GROUP BY u.id ORDER BY u.name").all()));
app.get("/api/parts",auth,(req,res)=>res.json(db.prepare("SELECT * FROM parts ORDER BY name").all()));
app.post("/api/parts",auth,admin,(req,res)=>{
 const {name,sku,quantity,unitPrice,minimumStock=5}=req.body||{};
 if(!name||!sku||!Number.isFinite(Number(quantity))||Number(quantity)<0||!Number.isFinite(Number(unitPrice))||Number(unitPrice)<0)return res.status(400).json({error:"Enter valid part details."});
 try{const info=db.prepare("INSERT INTO parts(name,sku,quantity,unit_price,minimum_stock) VALUES(?,?,?,?,?)").run(name.trim(),sku.trim(),Number(quantity),Number(unitPrice),Number(minimumStock));res.status(201).json(db.prepare("SELECT * FROM parts WHERE id=?").get(info.lastInsertRowid));}
 catch(e){res.status(409).json({error:"That SKU already exists."});}
});
app.patch("/api/parts/:id",auth,admin,(req,res)=>{
 const p=db.prepare("SELECT * FROM parts WHERE id=?").get(req.params.id);if(!p)return res.status(404).json({error:"Part not found."});
 const quantity=req.body.quantity===undefined?p.quantity:Number(req.body.quantity);
 if(!Number.isInteger(quantity)||quantity<0)return res.status(400).json({error:"Quantity must be a non-negative whole number."});
 db.prepare("UPDATE parts SET quantity=? WHERE id=?").run(quantity,p.id);res.json(db.prepare("SELECT * FROM parts WHERE id=?").get(p.id));
});
app.delete("/api/parts/:id",auth,admin,(req,res)=>{db.prepare("DELETE FROM parts WHERE id=?").run(req.params.id);res.json({ok:true});});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`CycleCare running at http://localhost:${PORT}`));
