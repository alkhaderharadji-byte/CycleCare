let currentUser = null;
let jobs = [];
let customers = [];
let parts = [];
let toastTimer;

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const today = () => new Date().toLocaleDateString("en-CA");
const money = amount => new Intl.NumberFormat("en-PH", {
  style: "currency", currency: "PHP"
}).format(Number(amount) || 0);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
}
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 5000);
}
function emptyRow(columns, message) {
  return `<tr><td colspan="${columns}" class="empty-state">${message}</td></tr>`;
}
function statusBadge(status) {
  return `<span class="pill ${String(status).toLowerCase().replaceAll(" ","-")}">${escapeHTML(status)}</span>`;
}
function setAuthView(loggedIn) {
  $("#authScreen").hidden = loggedIn;
  $("#appShell").hidden = !loggedIn;
}
function applyRole() {
  const admin = currentUser.role === "admin";
  $("#signedInLabel").textContent = `${currentUser.name} (${admin ? "Admin" : "Customer"})`;
  document.querySelectorAll("[data-admin-only]").forEach(el => el.hidden = !admin);
  $("#newRepairBtn").textContent = admin ? "+ New Repair" : "+ Request Repair";
  $("#newRepairBtn2").textContent = admin ? "+ Add Repair" : "+ Request Repair";
  $$(".nav-link").forEach(btn => {
    btn.hidden = !admin && ["dashboard","customers","inventory"].includes(btn.dataset.view);
  });
  navigate(admin ? "dashboard" : "repairs");
}
async function loadAllData() {
  const [jobResult, partResult, profileResult] = await Promise.all([
    supabaseClient.from("repair_jobs").select("*").order("created_at", {ascending:false}),
    supabaseClient.from("inventory_parts").select("*").order("name"),
    supabaseClient.from("profiles").select("*").order("full_name")
  ]);
  if (jobResult.error) throw jobResult.error;
  if (partResult.error) throw partResult.error;
  if (profileResult.error) throw profileResult.error;

  jobs = (jobResult.data || []).map(j => ({
    id:j.job_code, dbId:j.id, user_id:j.user_id, customer:j.customer,
    phone:j.phone, bike:j.bike, issue:j.issue, date:j.repair_date,
    status:j.status, cost:Number(j.cost)
  }));
  parts = (partResult.data || []).map(p => ({
    id:p.id, name:p.name, sku:p.sku, qty:p.qty, price:Number(p.price), min:p.min_qty
  }));
  customers = (profileResult.data || []).filter(p => p.role === "customer").map(p => ({
    id:p.id, name:p.full_name, phone:p.phone, email:p.email || "—"
  }));
}
async function startSession(authUser) {
  const {data, error} = await supabaseClient.from("profiles")
    .select("id,full_name,phone,role").eq("id", authUser.id).single();
  if (error) throw error;
  currentUser = {
    id:authUser.id, email:authUser.email, name:data.full_name,
    phone:data.phone, role:data.role
  };
  await loadAllData();
  setAuthView(true);
  applyRole();
  render();
}
function showAuthError(id, message) { $(id).textContent = message || ""; }

$("#showRegister").addEventListener("click", () => {
  $("#loginPanel").hidden = true; $("#registerPanel").hidden = false;
});
$("#showLogin").addEventListener("click", () => {
  $("#registerPanel").hidden = true; $("#loginPanel").hidden = false;
});

$("#loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const {data:result, error} = await supabaseClient.auth.signInWithPassword({
      email:data.email.trim(), password:data.password
    });
    if (error) throw error;
    await startSession(result.user);
    showAuthError("#loginError", "");
  } catch (error) {
    showAuthError("#loginError", error.message || "Unable to log in.");
  } finally { button.disabled = false; }
});

$("#registerForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const {data:result, error} = await supabaseClient.auth.signUp({
      email:data.email.trim().toLowerCase(),
      password:data.password,
      options:{data:{full_name:data.name.trim(), phone:data.phone.trim()}}
    });
    if (error) throw error;
    if (result.session) {
      await startSession(result.user);
      form.reset();
    } else {
      showAuthError("#registerError", "Account created. Check your email to confirm, then log in.");
    }
  } catch (error) {
    showAuthError("#registerError", error.message || "Unable to register.");
  } finally { button.disabled = false; }
});

$("#logoutBtn").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  currentUser = null; jobs = []; parts = []; customers = [];
  setAuthView(false);
  $("#loginForm").reset(); $("#registerForm").reset();
  $("#loginPanel").hidden = false; $("#registerPanel").hidden = true;
});

function getCustomers() { return customers; }
function renderDashboard() {
  $("#activeCount").textContent = jobs.filter(j => !["Completed","Ready for Pickup"].includes(j.status)).length;
  $("#readyCount").textContent = jobs.filter(j => j.status === "Ready for Pickup").length;
  $("#customerCount").textContent = customers.length;
  $("#lowStockCount").textContent = parts.filter(p => p.qty <= p.min).length;
  const recent = jobs.slice(0,5);
  $("#recentJobs").innerHTML = recent.length ? recent.map(j => `
    <tr><td><strong>${escapeHTML(j.id)}</strong></td><td>${escapeHTML(j.customer)}</td>
    <td>${escapeHTML(j.bike)}</td><td>${money(j.cost)}</td><td>${statusBadge(j.status)}</td></tr>
  `).join("") : emptyRow(5,"No repair jobs yet.");
  const low = parts.filter(p => p.qty <= p.min);
  $("#lowStockList").innerHTML = low.length ? low.map(p => `
    <div class="stock-item"><div><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(p.sku)}</small></div>
    <span class="stock-count">${p.qty} left</span></div>`).join("") :
    `<p class="empty-state">All parts are sufficiently stocked!</p>`;
}
function renderRepairs() {
  const search = ($("#repairSearch").value || "").toLowerCase();
  const status = $("#statusFilter").value;
  const visible = currentUser?.role === "customer" ? jobs.filter(j => j.user_id === currentUser.id) : jobs;
  const filtered = visible.filter(j =>
    [j.id,j.customer,j.bike,j.issue].some(v => String(v).toLowerCase().includes(search)) &&
    (!status || j.status === status)
  );
  $("#repairsTable").innerHTML = filtered.length ? filtered.map(j => `
    <tr><td><strong>${escapeHTML(j.id)}</strong></td>
    <td>${escapeHTML(j.customer)}<span class="subtext">${escapeHTML(j.phone)}</span></td>
    <td>${escapeHTML(j.bike)}<span class="subtext">${escapeHTML(j.issue)}</span></td>
    <td>${escapeHTML(j.date)}</td><td>${currentUser.role === "admin" ? `<select class="action-select" onchange="changeStatus('${j.dbId}',this.value)">
      ${["Received","In Progress","Ready for Pickup","Completed"].map(s=>`<option ${j.status===s?"selected":""}>${s}</option>`).join("")}
    </select>` : statusBadge(j.status)}</td>
    <td>${currentUser.role === "admin" || j.cost > 0 ? money(j.cost) : "To be assessed"}</td>
    <td>${currentUser.role === "admin" ? `<button class="small-btn" onclick="setCost('${j.dbId}')">Set cost</button> <button class="small-btn" onclick="deleteJob('${j.dbId}')">Delete</button>` : "—"}</td></tr>
  `).join("") : emptyRow(7,"No matching repair jobs found.");
}
async function changeStatus(dbId, status) {
  if (currentUser?.role !== "admin") return;
  const {error} = await supabaseClient.from("repair_jobs").update({status}).eq("id",dbId);
  if (error) return showToast(error.message);
  await refreshAndRender(); showToast("Repair status updated!");
}
async function setCost(dbId) {
  if (currentUser?.role !== "admin") return;
  const input = prompt("Repair cost in PHP:");
  if (!input?.trim()) return;
  const cost = Number(input);
  if (!Number.isFinite(cost) || cost < 0) return showToast("Enter a valid cost.");
  const {error} = await supabaseClient.from("repair_jobs").update({cost}).eq("id",dbId);
  if (error) return showToast(error.message);
  await refreshAndRender(); showToast("Cost updated!");
}
async function deleteJob(dbId) {
  if (currentUser?.role !== "admin" || !confirm("Delete this repair job?")) return;
  const {error} = await supabaseClient.from("repair_jobs").delete().eq("id",dbId);
  if (error) return showToast(error.message);
  await refreshAndRender(); showToast("Repair job deleted.");
}
function renderCustomers() {
  const search = ($("#customerSearch").value || "").toLowerCase();
  const filtered = customers.filter(c => [c.name,c.phone,c.email].some(v=>String(v||"").toLowerCase().includes(search)));
  $("#customersTable").innerHTML = filtered.length ? filtered.map(c => `
    <tr><td><strong>${escapeHTML(c.name)}</strong></td><td>${escapeHTML(c.phone||"—")}</td>
    <td>${escapeHTML(c.email||"—")}</td><td>${jobs.filter(j=>j.user_id===c.id).length}</td></tr>
  `).join("") : emptyRow(4,"No customers found.");
}
function renderParts() {
  const search = ($("#partSearch").value || "").toLowerCase();
  const lowOnly = $("#stockFilter").value === "low";
  const filtered = parts.filter(p => [p.name,p.sku].some(v=>v.toLowerCase().includes(search)) && (!lowOnly || p.qty<=p.min));
  $("#inventoryTable").innerHTML = filtered.length ? filtered.map(p => `
    <tr><td><strong>${escapeHTML(p.name)}</strong></td><td>${escapeHTML(p.sku)}</td><td>${p.qty}</td>
    <td>${money(p.price)}</td><td><span class="${p.qty<=p.min?"low-stock-label":"ok-stock-label"}">${p.qty<=p.min?"Low Stock":"In Stock"}</span></td>
    <td><button class="small-btn" onclick="adjustPart('${p.id}',-1)">−</button>
    <button class="small-btn" onclick="adjustPart('${p.id}',1)">+</button>
    <button class="small-btn" onclick="deletePart('${p.id}')">Delete</button></td></tr>
  `).join("") : emptyRow(6,"No matching parts found.");
}
async function adjustPart(id, amount) {
  if (currentUser?.role !== "admin") return;
  const part = parts.find(p=>p.id===id); if (!part) return;
  const {error} = await supabaseClient.from("inventory_parts").update({qty:Math.max(0,part.qty+amount)}).eq("id",id);
  if (error) return showToast(error.message);
  await refreshAndRender(); showToast("Inventory updated!");
}
async function deletePart(id) {
  if (currentUser?.role !== "admin" || !confirm("Delete this inventory item?")) return;
  const {error} = await supabaseClient.from("inventory_parts").delete().eq("id",id);
  if (error) return showToast(error.message);
  await refreshAndRender(); showToast("Part deleted.");
}
function navigate(view) {
  if (currentUser?.role === "customer" && view !== "repairs") view = "repairs";
  $$(".view").forEach(s=>s.classList.toggle("active",s.id===view+"View"));
  $$(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  $("#pageTitle").textContent = ({dashboard:"Dashboard",repairs:"Repair Jobs",customers:"Customers",inventory:"Parts Inventory"})[view];
  $("#sidebar").classList.remove("open");
}
$$(".nav-link").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.view)));
$$("[data-goto]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.goto)));
$("#menuBtn").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));

const backdrop = $("#modalBackdrop"), repairForm = $("#repairForm");
function openModal() {
  repairForm.reset(); repairForm.elements.date.value = today();
  const admin = currentUser?.role === "admin";
  ["customer","phone","cost","status"].forEach(n=>{
    const field=repairForm.elements[n];
    field.closest("label").hidden=!admin;
    field.required=admin; // a hidden required field silently blocks Save
  });
  if (!admin) {
    repairForm.elements.customer.value=currentUser.name;
    repairForm.elements.phone.value=currentUser.phone;
    repairForm.elements.cost.value="0";
    repairForm.elements.status.value="Received";
  }
  backdrop.querySelector("h2").textContent=admin?"New Repair Job":"Request a Repair";
  backdrop.classList.add("open");
}
function closeModal(){backdrop.classList.remove("open");}
$("#newRepairBtn").addEventListener("click",openModal);
$("#newRepairBtn2").addEventListener("click",openModal);
$("#closeModal").addEventListener("click",closeModal);
$("#cancelModal").addEventListener("click",closeModal);
backdrop.addEventListener("click",e=>{if(e.target===backdrop)closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});

repairForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const d=Object.fromEntries(new FormData(repairForm));
  const admin=currentUser.role==="admin";
  const code=`JOB-${Date.now().toString().slice(-8)}`;
  const record={
    job_code:code, user_id:admin?(customers.find(c=>c.phone===d.phone.trim())?.id ?? null):currentUser.id,
    customer:admin?d.customer.trim():currentUser.name,
    phone:admin?d.phone.trim():currentUser.phone,
    bike:d.bike.trim(), issue:d.issue.trim(), repair_date:d.date,
    status:admin?d.status:"Received", cost:admin?Number(d.cost):0
  };
  const button=repairForm.querySelector('button[type="submit"]');
  button.disabled=true;
  const {error}=await supabaseClient.from("repair_jobs").insert(record);
  button.disabled=false;
  if(error) return showToast(error.message);
  await refreshAndRender(); closeModal(); navigate("repairs"); showToast("Repair request saved!");
});

$("#addCustomerBtn").addEventListener("click",async()=>{
  if(currentUser?.role!=="admin") return;
  const name=prompt("Customer full name:"); if(!name?.trim()) return;
  const phone=prompt("Phone number:"); if(!phone?.trim()) return;
  const email=prompt("Email address:"); if(!email?.trim()) return;
  const password=prompt("Temporary password (at least 6 characters):"); if(!password) return;
  // Separate client so the admin stays logged in
  const temp=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{
    auth:{persistSession:false,autoRefreshToken:false,storageKey:"cyclecare-temp"}
  });
  const {error}=await temp.auth.signUp({
    email:email.trim().toLowerCase(), password,
    options:{data:{full_name:name.trim(),phone:phone.trim()}}
  });
  if(error) return showToast(error.message);
  await refreshAndRender(); showToast("Customer added!");
});
$("#addPartBtn").addEventListener("click",async()=>{
  if(currentUser?.role!=="admin") return;
  const name=prompt("Part name:"); if(!name?.trim()) return;
  const sku=prompt("SKU / part code:"); if(!sku?.trim()) return;
  const qty=Number(prompt("Starting quantity:","1"));
  const price=Number(prompt("Unit price in PHP:","0"));
  const min=Number(prompt("Low-stock alert level:","3"));
  if(![qty,price,min].every(Number.isFinite)||qty<0||price<0||min<0) return showToast("Enter valid non-negative numbers.");
  const {error}=await supabaseClient.from("inventory_parts").insert({name:name.trim(),sku:sku.trim(),qty,price,min_qty:min});
  if(error) return showToast(error.message);
  await refreshAndRender(); showToast("Part added successfully!");
});

$("#repairSearch").addEventListener("input",renderRepairs);
$("#statusFilter").addEventListener("change",renderRepairs);
$("#customerSearch").addEventListener("input",renderCustomers);
$("#partSearch").addEventListener("input",renderParts);
$("#stockFilter").addEventListener("change",renderParts);

function render(){renderDashboard();renderRepairs();renderCustomers();renderParts();}
async function refreshAndRender(){await loadAllData();render();}
function handleDatabaseError(error){
  console.error(error);
  showToast(error.message || "Could not load Supabase data.");
}

async function initialize() {
  try {
    const {data:{session},error}=await supabaseClient.auth.getSession();
    if(error) throw error;
    if(session?.user) {
      await startSession(session.user);
    } else {
      setAuthView(false);
    }
    supabaseClient.auth.onAuthStateChange(async(event,session)=>{
      if(event==="SIGNED_OUT"){currentUser=null;setAuthView(false);}
    });
  } catch(error) {
    setAuthView(false);
    showAuthError("#loginError",error.message || "Supabase setup error. Check your URL, key, SQL tables, and RLS policies.");
    handleDatabaseError(error);
  }
}
initialize();