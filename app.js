/***********************
 * SUPABASE CONFIG (TU PROYECTO)
 ***********************/
const SUPABASE_URL = "https://rjdyzzmhirzqpxbehrsm.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJqZHl6em1oaXJ6cXB4YmVocnNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk3MzE2NTcsImV4cCI6MjA4NTMwNzY1N30.ePY2l3cv8o9gkdbA4jgRHWRI-INHpEeyQfxD_hX3S7E";
const BUCKET = "product-photos";

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/***********************
 * DOM
 ***********************/
const year = document.getElementById("year");
year.textContent = new Date().getFullYear();

const loginCard = document.getElementById("loginCard");
const adminCard = document.getElementById("adminCard");
const btnLogout = document.getElementById("btnLogout");

const loginEmail = document.getElementById("loginEmail");
const loginPass = document.getElementById("loginPass");
const btnLogin = document.getElementById("btnLogin");
const loginMsg = document.getElementById("loginMsg");

const categoryEl = document.getElementById("category");
const nameEl = document.getElementById("name");
const sizesEl = document.getElementById("sizes");
const colorInternalEl = document.getElementById("colorInternal");
const descriptionEl = document.getElementById("description");
const photosEl = document.getElementById("photos");
const photoPreview = document.getElementById("photoPreview");
const activeEl = document.getElementById("active");

const btnSave = document.getElementById("btnSave");
const btnDuplicate = document.getElementById("btnDuplicate");
const btnClear = document.getElementById("btnClear");
const saveMsg = document.getElementById("saveMsg");
const editIdEl = document.getElementById("editId");

const listEl = document.getElementById("list");
const searchEl = document.getElementById("search");
const sortEl = document.getElementById("sort");
const btnReload = document.getElementById("btnReload");

/***********************
 * STATE
 ***********************/
let allItems = [];
let selectedFiles = [];

/***********************
 * HELPERS
 ***********************/
function escapeHtml(s){
  return (s ?? "").toString()
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

function norm(s){
  return (s ?? "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"")
    .trim();
}

function setMsg(el, text, ok=true){
  el.textContent = text || "";
  el.style.color = ok ? "var(--muted)" : "#ff6b6b";
}

function clearForm(){
  editIdEl.value = "";
  categoryEl.value = "ropa";
  nameEl.value = "";
  sizesEl.value = "";
  colorInternalEl.value = "";
  descriptionEl.value = "";
  activeEl.checked = true;
  photosEl.value = "";
  selectedFiles = [];
  photoPreview.innerHTML = "";
  setMsg(saveMsg, "");
}

function renderPreview(files){
  photoPreview.innerHTML = "";
  for(const f of files){
    const url = URL.createObjectURL(f);
    const div = document.createElement("div");
    div.className = "thumb";
    const img = document.createElement("img");
    img.src = url;
    img.alt = f.name;
    div.appendChild(img);
    photoPreview.appendChild(div);
  }
}

/***********************
 * AUTH UI
 ***********************/
async function refreshAuthUI(){
  const { data } = await sb.auth.getSession();
  const session = data.session;

  if(session){
    loginCard.classList.add("hidden");
    adminCard.classList.remove("hidden");
    btnLogout.classList.remove("hidden");
    await loadList();
  }else{
    loginCard.classList.remove("hidden");
    adminCard.classList.add("hidden");
    btnLogout.classList.add("hidden");
  }
}

/***********************
 * STORAGE UPLOAD
 ***********************/
async function uploadFiles(files){
  const urls = [];

  for(const f of files){
    const ext = (f.name.split(".").pop() || "jpg").toLowerCase();
    const safeExt = ["png","jpg","jpeg","webp"].includes(ext) ? ext : "jpg";
    const path = `cb/${Date.now()}-${Math.random().toString(16).slice(2)}.${safeExt}`;

    const { error: upErr } = await sb.storage
      .from(BUCKET)
      .upload(path, f, { cacheControl: "3600", upsert: false, contentType: f.type || undefined });

    if(upErr) throw new Error("Upload error: " + upErr.message);

    const { data: pub } = sb.storage.from(BUCKET).getPublicUrl(path);
    urls.push(pub.publicUrl);
  }

  return urls;
}

/***********************
 * DB
 ***********************/
async function loadList(){
  setMsg(saveMsg, "Cargando lista...");
  const { data, error } = await sb
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if(error){
    setMsg(saveMsg, "Error cargando lista: " + error.message, false);
    return;
  }
  allItems = data || [];
  renderList();
  setMsg(saveMsg, "");
}

function getFiltered(){
  const q = norm(searchEl.value);
  let arr = [...allItems];

  if(q){
    arr = arr.filter(x=>{
      const blob = norm(`${x.category} ${x.name} ${x.sizes_text} ${x.color_internal} ${x.description}`);
      return blob.includes(q);
    });
  }

  const sort = sortEl.value;
  if(sort === "az"){
    arr.sort((a,b)=> (a.name||"").localeCompare(b.name||"", "es", { sensitivity:"base" }));
  }else{
    arr.sort((a,b)=> new Date(b.created_at) - new Date(a.created_at));
  }

  return arr;
}

function renderList(){
  const arr = getFiltered();
  listEl.innerHTML = "";

  if(!arr.length){
    listEl.innerHTML = `<div class="muted">No hay productos.</div>`;
    return;
  }

  for(const x of arr){
    const imgUrl = (x.photos && x.photos.length) ? x.photos[0] : "";
    const div = document.createElement("div");
    div.className = "item";

    div.innerHTML = `
      <div class="itemTop">
        <div class="itemImg">${imgUrl ? `<img src="${escapeHtml(imgUrl)}" alt="foto">` : ""}</div>
        <div class="itemMeta">
          <p class="itemName">${escapeHtml(x.name)}</p>
          <p class="itemSub">${escapeHtml(x.description || "")}</p>
          <div class="badges">
            <span class="badge">${escapeHtml(x.category || "—")}</span>
            <span class="badge">Activo: ${x.active ? "sí" : "no"}</span>
            ${x.sizes_text ? `<span class="badge">Tallas: ${escapeHtml(x.sizes_text)}</span>` : `<span class="badge">Sin tallas</span>`}
            ${x.color_internal ? `<span class="badge">Color (interno): ${escapeHtml(x.color_internal)}</span>` : `<span class="badge">Color (interno): —</span>`}
            <span class="badge">Fotos: ${(x.photos || []).length}</span>
          </div>
        </div>
      </div>
      <div class="itemActions">
        <button class="btn" data-edit="${x.id}">Editar</button>
        <button class="btn" data-dup="${x.id}">Duplicar</button>
        <button class="btn danger" data-del="${x.id}">Eliminar</button>
      </div>
    `;

    listEl.appendChild(div);
  }
}

/***********************
 * EDIT / DUPLICATE / DELETE
 ***********************/
function fillForm(x){
  editIdEl.value = x.id;
  categoryEl.value = x.category || "ropa";
  nameEl.value = x.name || "";
  sizesEl.value = x.sizes_text || "";
  colorInternalEl.value = x.color_internal || "";
  descriptionEl.value = x.description || "";
  activeEl.checked = !!x.active;

  // No bajamos fotos existentes a input file (por seguridad del browser)
  photosEl.value = "";
  selectedFiles = [];
  photoPreview.innerHTML = "";
  setMsg(saveMsg, "Editando: " + (x.name || ""));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteItem(id){
  const ok = confirm("¿Eliminar este producto? (no se puede deshacer)");
  if(!ok) return;

  const { error } = await sb.from("products").delete().eq("id", id);
  if(error){
    alert("Error: " + error.message);
    return;
  }
  await loadList();
}

function duplicateItem(id){
  const x = allItems.find(i=>i.id===id);
  if(!x) return;
  editIdEl.value = "";
  categoryEl.value = x.category || "ropa";
  nameEl.value = (x.name || "") + " (copia)";
  sizesEl.value = x.sizes_text || "";
  colorInternalEl.value = x.color_internal || "";
  descriptionEl.value = x.description || "";
  activeEl.checked = !!x.active;

  // Fotos: en duplicado, por defecto se quedan igual (URLs)
  // pero si quieres que el duplicado tenga mismas fotos sin subir otra vez, lo guardamos en DB.
  // aquí solo avisamos:
  setMsg(saveMsg, "Duplicado listo. Presiona Guardar para crear el nuevo.");
}

async function save(){
  try{
    setMsg(saveMsg, "Guardando...");

    const payload = {
      category: categoryEl.value.trim() || "ropa",
      name: nameEl.value.trim(),
      sizes_text: sizesEl.value.trim(),
      color_internal: colorInternalEl.value.trim(),
      description: descriptionEl.value.trim(),
      active: !!activeEl.checked,
    };

    if(!payload.name){
      setMsg(saveMsg, "Falta el nombre.", false);
      return;
    }

    const editingId = editIdEl.value.trim();

    // si hay fotos nuevas, subimos y reemplazamos
    let photosUrls = null;
    if(selectedFiles.length){
      const uploaded = await uploadFiles(selectedFiles);
      photosUrls = uploaded;
    }

    if(editingId){
      // obtener item actual (para conservar fotos si no subiste nuevas)
      const current = allItems.find(i=>i.id===editingId);
      const nextPhotos = photosUrls ? photosUrls : (current?.photos || []);

      const { error } = await sb
        .from("products")
        .update({ ...payload, photos: nextPhotos })
        .eq("id", editingId);

      if(error) throw new Error(error.message);

      setMsg(saveMsg, "Actualizado ✅");
    }else{
      const { error } = await sb
        .from("products")
        .insert([{ ...payload, photos: photosUrls || [] }]);

      if(error) throw new Error(error.message);

      setMsg(saveMsg, "Guardado ✅");
    }

    clearForm();
    await loadList();
  }catch(err){
    console.error(err);
    setMsg(saveMsg, "Error: " + (err?.message || err), false);
  }
}

/***********************
 * EVENTS
 ***********************/
btnLogin.addEventListener("click", async ()=>{
  try{
    setMsg(loginMsg, "Entrando...");
    const email = loginEmail.value.trim();
    const password = loginPass.value;

    const { error } = await sb.auth.signInWithPassword({ email, password });
    if(error){
      setMsg(loginMsg, "Error: " + error.message, false);
      return;
    }
    setMsg(loginMsg, "Listo ✅");
    await refreshAuthUI();
  }catch(e){
    setMsg(loginMsg, "Error: " + (e?.message || e), false);
  }
});

btnLogout.addEventListener("click", async ()=>{
  await sb.auth.signOut();
  clearForm();
  await refreshAuthUI();
});

photosEl.addEventListener("change", ()=>{
  selectedFiles = Array.from(photosEl.files || []);
  renderPreview(selectedFiles);
});

btnSave.addEventListener("click", save);

btnDuplicate.addEventListener("click", ()=>{
  const editingId = editIdEl.value.trim();
  if(editingId){
    duplicateItem(editingId);
  }else{
    // duplicar lo actual (en form) como copia rápida:
    nameEl.value = (nameEl.value.trim() || "Producto") + " (copia)";
    editIdEl.value = "";
    setMsg(saveMsg, "Duplicado listo. Presiona Guardar.");
  }
});

btnClear.addEventListener("click", clearForm);

btnReload.addEventListener("click", loadList);

searchEl.addEventListener("input", renderList);
sortEl.addEventListener("change", renderList);

listEl.addEventListener("click", (e)=>{
  const btn = e.target.closest("button");
  if(!btn) return;

  const editId = btn.getAttribute("data-edit");
  const dupId = btn.getAttribute("data-dup");
  const delId = btn.getAttribute("data-del");

  if(editId){
    const x = allItems.find(i=>i.id===editId);
    if(x) fillForm(x);
  }
  if(dupId){
    duplicateItem(dupId);
  }
  if(delId){
    deleteItem(delId);
  }
});

/***********************
 * START
 ***********************/
sb.auth.onAuthStateChange(()=> refreshAuthUI());
refreshAuthUI();