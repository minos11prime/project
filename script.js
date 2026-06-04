// ── Persistent state ──
let products  = JSON.parse(localStorage.getItem("inv_products"))  || [];
let settings  = JSON.parse(localStorage.getItem("inv_settings"))  || {
    currency:  "₹",
    threshold: 10,
    appName:   "InvTrack"
};

function saveProducts()  { localStorage.setItem("inv_products", JSON.stringify(products)); }
function saveSettings()  { localStorage.setItem("inv_settings", JSON.stringify(settings)); }

// ── Category badge colours ──
const BADGES = ["badge-teal","badge-blue","badge-purple","badge-amber","badge-coral","badge-green"];
const catColors = {};
function badgeClass(cat) {
    if (!catColors[cat]) catColors[cat] = BADGES[Object.keys(catColors).length % BADGES.length];
    return catColors[cat];
}

// ── Currency helper ──
function cur(n) { return settings.currency + Number(n).toLocaleString("en-IN", {maximumFractionDigits:2}); }
function curInt(n) { return settings.currency + Number(n).toLocaleString("en-IN", {maximumFractionDigits:0}); }

// ── Toast ──
let toastTimer;
function toast(msg) {
    let t = document.getElementById("__toast");
    if (!t) {
        t = document.createElement("div");
        t.id = "__toast";
        t.className = "toast";
        t.innerHTML = `<i class="ti ti-check"></i><span id="__toastMsg"></span>`;
        document.body.appendChild(t);
    }
    document.getElementById("__toastMsg").textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2800);
}

// ── SPA Router ──
const pages = ["dashboard","products","reports","settings"];
let currentPage = "dashboard";

function navigate(page) {
    if (!pages.includes(page)) page = "dashboard";
    currentPage = page;

    // Update sidebar
    document.querySelectorAll(".nav-item").forEach(el => {
        el.classList.toggle("active", el.dataset.page === page);
    });

    // Render template
    const main = document.getElementById("mainContent");
    const tpl  = document.getElementById("tpl-" + page);
    main.innerHTML = "";
    main.appendChild(tpl.content.cloneNode(true));

    // Update brand name
    const brandEl = document.querySelector(".sidebar-brand span");
    if (brandEl) brandEl.textContent = settings.appName;

    // Boot page
    const boots = { dashboard: bootDashboard, products: bootProducts, reports: bootReports, settings: bootSettings };
    if (boots[page]) boots[page]();
}

// ── Shared table row builder ──
function buildRow(p, idx) {
    const badge    = badgeClass(p.category);
    const qtyClass = Number(p.quantity) < settings.threshold ? "qty-low" : "qty-ok";
    const total    = curInt(Number(p.quantity) * Number(p.price));
    return `<tr>
        <td>${p.name}</td>
        <td><span class="badge ${badge}">${p.category}</span></td>
        <td class="${qtyClass}">${p.quantity}</td>
        <td>${cur(p.price)}</td>
        <td>${total}</td>
        <td><div class="action-btns">
            <button class="btn-icon" onclick="App.edit(${idx})" title="Edit"><i class="ti ti-edit"></i></button>
            <button class="btn-icon del" onclick="App.del(${idx})" title="Delete"><i class="ti ti-trash"></i></button>
        </div></td>
    </tr>`;
}

function emptyRow(cols) {
    return `<tr class="empty-row"><td colspan="${cols}"><div class="empty-state"><i class="ti ti-package-off"></i><p>No products found</p></div></td></tr>`;
}

// ── Global edit/delete (called from inline onclick) ──
window.App = {
    edit(idx) {
        if (currentPage === "dashboard") dashEditProduct(idx);
        else if (currentPage === "products") prodEditProduct(idx);
    },
    del(idx) {
        if (confirm("Delete this product?")) {
            products.splice(idx, 1);
            saveProducts();
            toast("Product deleted");
            navigate(currentPage);
        }
    }
};

// ════════════════════════════════
// DASHBOARD
// ════════════════════════════════
let dashEditIndex = null;

function bootDashboard() {
    dashEditIndex = null;
    dashRenderStats();
    dashRenderTable(products);

    document.getElementById("toggleFormBtn").addEventListener("click", () => {
        dashEditIndex = null;
        document.getElementById("productForm").reset();
        document.getElementById("formTitle").textContent = "Add new product";
        document.getElementById("submitBtn").innerHTML = '<i class="ti ti-device-floppy"></i> Save product';
        document.getElementById("formPanel").classList.add("open");
    });

    document.getElementById("closeFormBtn").addEventListener("click", dashCloseForm);
    document.getElementById("cancelBtn").addEventListener("click", dashCloseForm);

    document.getElementById("productForm").addEventListener("submit", e => {
        e.preventDefault();
        const p = {
            name:     document.getElementById("productName").value.trim(),
            category: document.getElementById("category").value.trim(),
            quantity: document.getElementById("quantity").value,
            price:    document.getElementById("price").value
        };
        if (dashEditIndex === null) products.push(p);
        else { products[dashEditIndex] = p; dashEditIndex = null; }
        saveProducts();
        dashCloseForm();
        dashRenderStats();
        dashRenderTable(products);
        toast(dashEditIndex === null ? "Product saved" : "Product updated");
    });

    document.getElementById("search").addEventListener("input", e => {
        const q = e.target.value.toLowerCase();
        const filtered = q ? products.filter(p =>
            p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
        ) : products;
        dashRenderTable(filtered);
    });
}

function dashCloseForm() {
    document.getElementById("formPanel").classList.remove("open");
    document.getElementById("productForm").reset();
    dashEditIndex = null;
}

function dashEditProduct(idx) {
    dashEditIndex = idx;
    const p = products[idx];
    document.getElementById("productName").value = p.name;
    document.getElementById("category").value    = p.category;
    document.getElementById("quantity").value    = p.quantity;
    document.getElementById("price").value       = p.price;
    document.getElementById("formTitle").textContent = "Edit product";
    document.getElementById("submitBtn").innerHTML   = '<i class="ti ti-check"></i> Update product';
    document.getElementById("formPanel").classList.add("open");
}

function dashRenderStats() {
    document.getElementById("totalProducts").textContent = products.length;
    const low = products.filter(p => Number(p.quantity) < settings.threshold).length;
    document.getElementById("lowStock").textContent = low;
    const val = products.reduce((s,p) => s + Number(p.quantity)*Number(p.price), 0);
    document.getElementById("inventoryValue").textContent = curInt(val);
    const cats = new Set(products.map(p => p.category)).size;
    document.getElementById("totalCategories").textContent = cats;
}

function dashRenderTable(list) {
    document.getElementById("productTable").innerHTML =
        list.length ? list.map((p,i) => buildRow(p, products.indexOf(p))).join("") : emptyRow(6);
}

// ════════════════════════════════
// PRODUCTS
// ════════════════════════════════
let prodEditIndex = null;

function bootProducts() {
    prodEditIndex = null;
    prodPopulateFilters();
    prodRenderTable();

    document.getElementById("prodAddBtn").addEventListener("click", () => {
        prodEditIndex = null;
        document.getElementById("prodForm").reset();
        document.getElementById("prodFormTitle").textContent = "Add new product";
        document.getElementById("prodSubmitBtn").innerHTML = '<i class="ti ti-device-floppy"></i> Save product';
        document.getElementById("prodFormPanel").classList.add("open");
    });

    document.getElementById("prodCloseBtn").addEventListener("click",  prodCloseForm);
    document.getElementById("prodCancelBtn").addEventListener("click", prodCloseForm);

    document.getElementById("prodForm").addEventListener("submit", e => {
        e.preventDefault();
        const p = {
            name:     document.getElementById("pName").value.trim(),
            category: document.getElementById("pCategory").value.trim(),
            quantity: document.getElementById("pQuantity").value,
            price:    document.getElementById("pPrice").value
        };
        const isEdit = prodEditIndex !== null;
        if (!isEdit) products.push(p);
        else { products[prodEditIndex] = p; prodEditIndex = null; }
        saveProducts();
        prodCloseForm();
        prodPopulateFilters();
        prodRenderTable();
        toast(isEdit ? "Product updated" : "Product saved");
    });

    ["prodSearch","prodCategoryFilter","prodStockFilter","prodSort"].forEach(id => {
        document.getElementById(id).addEventListener("change", prodRenderTable);
        document.getElementById(id).addEventListener("input",  prodRenderTable);
    });
}

function prodCloseForm() {
    document.getElementById("prodFormPanel").classList.remove("open");
    document.getElementById("prodForm").reset();
    prodEditIndex = null;
}

function prodEditProduct(idx) {
    prodEditIndex = idx;
    const p = products[idx];
    document.getElementById("pName").value     = p.name;
    document.getElementById("pCategory").value = p.category;
    document.getElementById("pQuantity").value = p.quantity;
    document.getElementById("pPrice").value    = p.price;
    document.getElementById("prodFormTitle").textContent = "Edit product";
    document.getElementById("prodSubmitBtn").innerHTML   = '<i class="ti ti-check"></i> Update product';
    document.getElementById("prodFormPanel").classList.add("open");
}

function prodPopulateFilters() {
    const sel  = document.getElementById("prodCategoryFilter");
    const prev = sel.value;
    const cats = [...new Set(products.map(p => p.category))].sort();
    sel.innerHTML = '<option value="">All categories</option>' +
        cats.map(c => `<option value="${c}" ${c===prev?'selected':''}>${c}</option>`).join("");
}

function prodRenderTable() {
    const q      = (document.getElementById("prodSearch").value || "").toLowerCase();
    const cat    = document.getElementById("prodCategoryFilter").value;
    const stock  = document.getElementById("prodStockFilter").value;
    const sortBy = document.getElementById("prodSort").value;

    let list = products.filter(p => {
        if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) return false;
        if (cat && p.category !== cat) return false;
        if (stock === "low" && Number(p.quantity) >= settings.threshold) return false;
        if (stock === "ok"  && Number(p.quantity) <  settings.threshold) return false;
        return true;
    });

    const [field, dir] = sortBy.split("-");
    list.sort((a, b) => {
        let va = field === "name" ? a.name : Number(a[field]);
        let vb = field === "name" ? b.name : Number(b[field]);
        if (va < vb) return dir === "asc" ? -1 : 1;
        if (va > vb) return dir === "asc" ?  1 : -1;
        return 0;
    });

    document.getElementById("prodTable").innerHTML =
        list.length ? list.map(p => buildRow(p, products.indexOf(p))).join("") : emptyRow(6);
}

// ════════════════════════════════
// REPORTS
// ════════════════════════════════
function bootReports() {
    // Stats row
    const val  = products.reduce((s,p) => s + Number(p.quantity)*Number(p.price), 0);
    const low  = products.filter(p => Number(p.quantity) < settings.threshold).length;
    const cats = new Set(products.map(p => p.category)).size;
    const avgPrice = products.length ? products.reduce((s,p) => s+Number(p.price),0)/products.length : 0;

    document.getElementById("reportStats").innerHTML = `
        <div class="stat-card"><div class="stat-icon teal"><i class="ti ti-package"></i></div><div><div class="stat-label">Total products</div><div class="stat-value">${products.length}</div></div></div>
        <div class="stat-card"><div class="stat-icon blue"><i class="ti ti-currency-rupee"></i></div><div><div class="stat-label">Total value</div><div class="stat-value">${curInt(val)}</div></div></div>
        <div class="stat-card"><div class="stat-icon amber"><i class="ti ti-alert-triangle"></i></div><div><div class="stat-label">Low stock</div><div class="stat-value">${low}</div></div></div>
        <div class="stat-card"><div class="stat-icon purple"><i class="ti ti-tag"></i></div><div><div class="stat-label">Categories</div><div class="stat-value">${cats}</div></div></div>
        <div class="stat-card"><div class="stat-icon coral"><i class="ti ti-coin"></i></div><div><div class="stat-label">Avg price</div><div class="stat-value">${cur(avgPrice.toFixed(0))}</div></div></div>
    `;

    // Aggregate by category
    const catMap = {};
    products.forEach(p => {
        if (!catMap[p.category]) catMap[p.category] = { qty: 0, val: 0 };
        catMap[p.category].qty += Number(p.quantity);
        catMap[p.category].val += Number(p.quantity) * Number(p.price);
    });
    const labels   = Object.keys(catMap);
    const qtyData  = labels.map(l => catMap[l].qty);
    const valData  = labels.map(l => Math.round(catMap[l].val));
    const palette  = ["#6366f1","#0f6e56","#854f0b","#185fa5","#993c1d","#534ab7","#3b6d11"];

    if (products.length === 0) {
        ["chartCategory","chartValue"].forEach(id => {
            const ctx = document.getElementById(id);
            if (ctx) ctx.parentElement.innerHTML += '<p style="text-align:center;color:#9ca3af;font-size:13px;padding:20px 0">No data yet — add some products first.</p>';
        });
    } else {
        new Chart(document.getElementById("chartCategory"), {
            type: "bar",
            data: { labels, datasets: [{ label: "Quantity", data: qtyData, backgroundColor: palette, borderRadius: 6 }] },
            options: { plugins:{ legend:{display:false} }, scales:{ y:{beginAtZero:true, grid:{color:"#f3f4f6"} }, x:{grid:{display:false}} }, responsive:true }
        });
        new Chart(document.getElementById("chartValue"), {
            type: "doughnut",
            data: { labels, datasets: [{ data: valData, backgroundColor: palette, borderWidth: 2, borderColor: "#fff" }] },
            options: { plugins:{ legend:{ position:"bottom", labels:{ boxWidth:12, font:{size:12} } } }, responsive:true }
        });
    }

    // Low stock table
    const lowItems = products.filter(p => Number(p.quantity) < settings.threshold);
    document.getElementById("lowStockTable").innerHTML = lowItems.length
        ? lowItems.map(p => `<tr>
            <td>${p.name}</td>
            <td><span class="badge ${badgeClass(p.category)}">${p.category}</span></td>
            <td class="qty-low">${p.quantity}</td>
            <td>${cur(p.price)}</td>
          </tr>`).join("")
        : `<tr class="empty-row"><td colspan="4"><div class="empty-state"><i class="ti ti-circle-check"></i><p>All items are well stocked</p></div></td></tr>`;
}

// ════════════════════════════════
// SETTINGS
// ════════════════════════════════
function bootSettings() {
    document.getElementById("setCurrency").value  = settings.currency;
    document.getElementById("setThreshold").value = settings.threshold;
    document.getElementById("setAppName").value   = settings.appName;

    document.getElementById("saveSettingsBtn").addEventListener("click", () => {
        settings.currency  = document.getElementById("setCurrency").value.trim()  || "₹";
        settings.threshold = parseInt(document.getElementById("setThreshold").value) || 10;
        settings.appName   = document.getElementById("setAppName").value.trim()   || "InvTrack";
        saveSettings();
        const brandEl = document.querySelector(".sidebar-brand span");
        if (brandEl) brandEl.textContent = settings.appName;
        toast("Settings saved");
    });

    document.getElementById("exportBtn").addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(products, null, 2)], {type:"application/json"});
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "inventory.json";
        a.click();
        toast("Data exported");
    });

    document.getElementById("importFile").addEventListener("change", e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            try {
                const data = JSON.parse(ev.target.result);
                if (!Array.isArray(data)) throw new Error("Invalid format");
                products = data;
                saveProducts();
                toast(`Imported ${data.length} products`);
            } catch { toast("Import failed — invalid JSON"); }
        };
        reader.readAsText(file);
    });

    document.getElementById("clearBtn").addEventListener("click", () => {
        if (confirm("This will permanently delete all products. Are you sure?")) {
            products = [];
            saveProducts();
            toast("All data cleared");
        }
    });
}

// ── Sidebar navigation ──
document.querySelectorAll(".nav-item").forEach(el => {
    el.addEventListener("click", e => {
        e.preventDefault();
        navigate(el.dataset.page);
    });
});

// ── Boot ──
navigate("dashboard");
