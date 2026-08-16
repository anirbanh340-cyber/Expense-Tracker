const API_BASE = "/api";

// ---------- DOM references ----------
const titleInput = document.querySelector("#title");
const amountInput = document.querySelector("#amount");
const notesInput = document.querySelector("#notes");
const addBtn = document.querySelector("#addBtn");
const cancelEditBtn = document.querySelector("#cancelEditBtn");
const formTitle = document.querySelector("#formTitle");
const expenseList = document.querySelector("#expenseList");
const message = document.querySelector("#message");
const categoryInput = document.querySelector("#Category");
const dateValue = document.querySelector("#date");
const searchInput = document.querySelector("#search");
const categoryFilter = document.querySelector("#categoryFilter");
const budgetInput = document.querySelector("#budget");
const monthSelector = document.querySelector("#monthSelector");
const saveBudgetBtn = document.querySelector("#addBtn1");
const budgetDisplay = document.querySelector("#budgetAmount");
const remainingBudgetEl = document.querySelector("#remainingBudget");
const progressBar = document.querySelector("#progress-bar");
const progressText = document.querySelector("#progress-text");
const sortLowHigh = document.querySelector("#sortLowHigh");
const sortHighLow = document.querySelector("#sortHighLow");
const sortDateNew = document.querySelector("#sortDateNew");
const exportBtn = document.querySelector("#exportBtn");
const toast = document.querySelector("#toast");
const totalExpenseEl = document.querySelector("#totalExpense");
const transactionCountEl = document.querySelector("#transactionCount");
const topCategoryEl = document.querySelector("#topCategory");
const chartEmpty = document.querySelector("#chartEmpty");

// ---------- State ----------
let editId = null; // Mongo _id of the expense currently being edited (null = "adding new")
let budget = 0;
let selectedMonth = new Date().toISOString().slice(0, 7);
let currentSort = "dateDesc";
let searchDebounce = null;
let categoryChart = null;

// ---------- Helpers ----------
function showToast(text, type = "info") {
    toast.textContent = text;
    toast.className = `toast show ${type}`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove("show"), 2600);
}

function setMessage(text, color) {
    message.textContent = text;
    message.style.color = color || "var(--muted)";
}

function money(n) {
    return "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

async function apiRequest(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };
    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        credentials: "same-origin",
        headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        if (res.status === 401 && window.handleUnauthorized) {
            window.handleUnauthorized();
        }
        throw new Error(data.message || "Something went wrong");
    }
    return data;
}

// ---------- Budget ----------
async function loadBudget() {
    try {
        const data = await apiRequest(`/budget?month=${encodeURIComponent(selectedMonth)}`);
        budget = data.amount || 0;
        renderBudget();
    } catch (err) {
        showToast("Could not load budget: " + err.message, "error");
    }
}

saveBudgetBtn.addEventListener("click", async function () {
    const value = Number(budgetInput.value);
    if (!value || value <= 0) {
        setMessage("Please enter a valid budget amount", "var(--bad)");
        return;
    }
    saveBudgetBtn.disabled = true;
    saveBudgetBtn.textContent = "Saving…";
    try {
        const data = await apiRequest("/budget", {
            method: "PUT",
            body: JSON.stringify({ amount: value, month: selectedMonth }),
        });
        budget = data.amount;
        renderBudget();
        budgetInput.value = "";
        showToast("Budget saved", "success");
    } catch (err) {
        setMessage(err.message, "var(--bad)");
    } finally {
        saveBudgetBtn.disabled = false;
        saveBudgetBtn.textContent = "Save Budget";
    }
});

function renderBudget() {
    budgetDisplay.textContent = money(budget);
}

function renderRemainingBudget(total) {
    const remaining = budget - total;
    remainingBudgetEl.textContent = money(remaining);
    remainingBudgetEl.style.color = remaining < 0 ? "var(--bad)" : "var(--text)";
}

function renderProgressBar(total) {
    if (budget === 0) {
        progressBar.style.width = "0%";
        progressText.textContent = "Set a budget to track your progress";
        return;
    }
    let percentage = (total / budget) * 100;
    if (percentage > 100) percentage = 100;

    progressBar.style.width = percentage + "%";
    progressBar.style.background =
        percentage >= 100
            ? "var(--bad)"
            : percentage >= 80
            ? "linear-gradient(90deg,#f59e0b,#ff4d6d)"
            : "linear-gradient(90deg, var(--good), var(--accent))";
    progressText.textContent = percentage.toFixed(1) + "% of budget used";
}

// ---------- Add / Edit ----------
addBtn.addEventListener("click", async function () {
    const title = titleInput.value.trim();
    const amount = amountInput.value;
    const date = dateValue.value;
    const category = categoryInput.value;
    const notes = notesInput.value.trim();

    if (title === "" || amount === "" || date === "") {
        setMessage("Please fill all required fields", "var(--bad)");
        return;
    }
    if (title.length > 120) {
        setMessage("Title must be 120 characters or fewer", "var(--bad)");
        return;
    }
    if (Number(amount) <= 0) {
        setMessage("Amount must be greater than 0", "var(--bad)");
        return;
    }

    const payload = { title, amount: Number(amount), category, date, notes };

    addBtn.disabled = true;
    addBtn.dataset.originalText = addBtn.textContent;
    addBtn.textContent = editId === null ? "Adding…" : "Updating…";
    try {
        if (editId === null) {
            await apiRequest("/expenses", {
                method: "POST",
                body: JSON.stringify(payload),
            });
            setMessage("Expense added", "var(--good)");
            showToast("Expense added", "success");
        } else {
            await apiRequest(`/expenses/${editId}`, {
                method: "PUT",
                body: JSON.stringify(payload),
            });
            setMessage("Expense updated", "var(--accent)");
            showToast("Expense updated", "success");
            exitEditMode();
        }
        clearForm();
        refreshAll();
    } catch (err) {
        setMessage(err.message, "var(--bad)");
        showToast(err.message, "error");
    } finally {
        addBtn.disabled = false;
        addBtn.textContent = addBtn.dataset.originalText || "Add Expense";
    }
});

cancelEditBtn.addEventListener("click", function () {
    exitEditMode();
    clearForm();
});

function enterEditMode(expense) {
    editId = expense._id;
    titleInput.value = expense.title;
    amountInput.value = expense.amount;
    categoryInput.value = expense.category;
    dateValue.value = expense.date;
    notesInput.value = expense.notes || "";

    formTitle.textContent = "Edit Expense";
    addBtn.textContent = "Update Expense";
    cancelEditBtn.classList.remove("hidden");
    titleInput.focus();
}

function exitEditMode() {
    editId = null;
    formTitle.textContent = "Add Expense";
    addBtn.textContent = "Add Expense";
    cancelEditBtn.classList.add("hidden");
}

function clearForm() {
    titleInput.value = "";
    amountInput.value = "";
    dateValue.value = "";
    notesInput.value = "";
}

// ---------- Search / Filter / Sort ----------
searchInput.addEventListener("input", function () {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(refreshAll, 300);
});

categoryFilter.addEventListener("change", refreshAll);

sortLowHigh.addEventListener("click", function () {
    currentSort = "amountAsc";
    refreshAll();
});
sortHighLow.addEventListener("click", function () {
    currentSort = "amountDesc";
    refreshAll();
});
sortDateNew.addEventListener("click", function () {
    currentSort = "dateDesc";
    refreshAll();
});

// ---------- Fetch + render expenses ----------
async function loadExpenses() {
    expenseList.innerHTML = `<li class="loading-state">Loading expenses…</li>`;

    const params = new URLSearchParams();
    if (searchInput.value) params.set("search", searchInput.value);
    if (categoryFilter.value && categoryFilter.value !== "All") {
        params.set("category", categoryFilter.value);
    }
    params.set("sort", currentSort);
    params.set("month", selectedMonth);

    try {
        const expenses = await apiRequest(`/expenses?${params.toString()}`);
        renderExpenseList(expenses);
    } catch (err) {
        expenseList.innerHTML = `<li class="empty-state"><h3>Something went wrong</h3><p>${err.message}</p></li>`;
    }
}

function renderExpenseList(expenses) {
    if (expenses.length === 0) {
        expenseList.innerHTML = `
            <div class="empty-state">
                <h3>📂 No expenses found</h3>
                <p>Try a different search/filter, or add your first expense.</p>
            </div>`;
        return;
    }

    const categoryIcons = {
        Food: "🍔", Travel: "✈️", Cinema: "🎬", Study: "📚",
        Bills: "🧾", Shopping: "🛍️", Other: "📦",
    };

    expenseList.innerHTML = "";
    for (const expense of expenses) {
        const li = document.createElement("li");
        li.innerHTML = `
            <div class="expense-info">
                <h3>${escapeHtml(expense.title)}</h3>
                <p class="expense-amount">${money(expense.amount)}</p>
                ${expense.notes ? `<p>${escapeHtml(expense.notes)}</p>` : ""}
                <p>${formatDate(expense.date)} · <span class="expense-tag">${categoryIcons[expense.category] || "📦"} ${expense.category}</span></p>
            </div>
        `;

        const actions = document.createElement("div");
        actions.classList.add("list-actions");

        const editBtn = document.createElement("button");
        editBtn.textContent = "Edit";
        editBtn.classList.add("edit-btn");
        editBtn.addEventListener("click", () => enterEditMode(expense));

        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";
        deleteBtn.classList.add("delete-btn");
        deleteBtn.addEventListener("click", () => handleDelete(expense._id));

        actions.appendChild(editBtn);
        actions.appendChild(deleteBtn);
        li.appendChild(actions);
        expenseList.appendChild(li);
    }
}

async function handleDelete(id) {
    if (!window.confirm("Delete this expense? This action cannot be undone.")) return;
    try {
        await apiRequest(`/expenses/${id}`, { method: "DELETE" });
        showToast("Expense deleted", "success");
        if (editId === id) {
            exitEditMode();
            clearForm();
        }
        refreshAll();
    } catch (err) {
        showToast(err.message, "error");
    }
}

function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

function formatDate(isoDate) {
    if (!isoDate) return "";
    const d = new Date(isoDate);
    if (isNaN(d)) return isoDate;
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// ---------- Stats + chart ----------
async function loadStats() {
    try {
        const stats = await apiRequest(`/expenses/stats?month=${encodeURIComponent(selectedMonth)}`);
        totalExpenseEl.textContent = money(stats.total);
        transactionCountEl.textContent = stats.transactionCount;
        topCategoryEl.textContent = stats.topCategory;

        renderRemainingBudget(stats.total);
        renderProgressBar(stats.total);
        renderChart(stats.categoryTotals);
    } catch (err) {
        showToast("Could not load stats: " + err.message, "error");
    }
}

function renderChart(categoryTotals) {
    const labels = Object.keys(categoryTotals || {});
    const values = Object.values(categoryTotals || {});

    if (labels.length === 0) {
        chartEmpty.classList.remove("hidden");
        if (categoryChart) {
            categoryChart.destroy();
            categoryChart = null;
        }
        return;
    }
    chartEmpty.classList.add("hidden");

    const palette = ["#4f8cff", "#7c5cff", "#22c55e", "#f59e0b", "#ff4d6d", "#06b6d4", "#a3e635"];
    const ctx = document.querySelector("#categoryChart").getContext("2d");

    if (categoryChart) categoryChart.destroy();
    categoryChart = new Chart(ctx, {
        type: "doughnut",
        data: {
            labels,
            datasets: [{
                data: values,
                backgroundColor: labels.map((_, i) => palette[i % palette.length]),
                borderColor: "#10152a",
                borderWidth: 3,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "right",
                    labels: { color: "#eef1fb", boxWidth: 12, font: { size: 12 } },
                },
            },
        },
    });
}

// ---------- CSV export ----------
exportBtn.addEventListener("click", async function () {
    try {
        const expenses = await apiRequest(`/expenses?month=${encodeURIComponent(selectedMonth)}`);
        if (expenses.length === 0) {
            showToast("No expenses to export", "info");
            return;
        }
        const header = ["Title", "Amount", "Category", "Date", "Notes"];
        const csvCell = (value) => {
            const text = String(value ?? "");
            return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        };
        const rows = expenses.map((e) => [e.title, e.amount, e.category, e.date, e.notes || ""]);
        const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");

        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `expenses-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("CSV exported", "success");
    } catch (err) {
        showToast(err.message, "error");
    }
});

// ---------- Init ----------
function refreshAll() {
    loadExpenses();
    loadStats();
}

function setSelectedMonth(month) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;
    selectedMonth = month;
    loadBudget();
    refreshAll();
}

monthSelector?.addEventListener("change", () => setSelectedMonth(monthSelector.value));

async function init() {
    if (monthSelector) monthSelector.value = selectedMonth;
    const user = window.authReady ? await window.authReady : null;
    if (!user) {
        if (window.showLogin) window.showLogin();
        return;
    }
    await loadBudget();
    refreshAll();
}

init();
