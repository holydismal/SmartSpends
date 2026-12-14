const $ = (id) => document.getElementById(id);
const KEY = "smartSpendNoPHP";

const fmt = (n) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(Number(n) || 0);

const dateNow = () => new Date().toISOString().slice(0, 10);

let db;

try {
  db =
    JSON.parse(localStorage.getItem(KEY)) ||
    { budget: 0, expenses: [], goals: [] };
} catch {
  db = { budget: 0, expenses: [], goals: [] };
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
  render();
}

function monthItems() {
  return db.expenses.filter(
    (expense) => expense.date.slice(0, 7) === dateNow().slice(0, 7)
  );
}

function spent() {
  return monthItems().reduce(
    (total, expense) => total + Number(expense.amount),
    0
  );
}

function safe(value) {
  const replacements = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return String(value).replace(/[&<>"']/g, (character) => replacements[character]);
}

function render() {
  const total = spent();
  const left = db.budget - total;
  const pct = db.budget
    ? Math.min(100, (total / db.budget) * 100)
    : 0;

  $("totalBudget").textContent = fmt(db.budget);
  $("totalSpent").textContent = fmt(total);
  $("remaining").textContent = fmt(left);
  $("goalCount").textContent = db.goals.length;

  $("progress").style.width = `${pct}%`;
  $("progressText").textContent = db.budget
    ? `${Math.round(pct)}% used · ${fmt(left)} remaining`
    : "Set a budget to begin tracking.";

  $("budgetInput").value = db.budget || "";
  $("budgetSummary").textContent =
    `Spent this month: ${fmt(total)} · Remaining: ${fmt(left)}`;

  const recent = [...monthItems()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  $("recent").innerHTML = recent.length
    ? recent
        .map(
          (expense) =>
            `<p>${safe(expense.name)} <b>${fmt(expense.amount)}</b>` +
            ` <small>· ${safe(expense.date)}</small></p>`
        )
        .join("")
    : "No expenses yet.";

  const query = $("search").value.toLowerCase();
  const rows = [...db.expenses]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((expense) =>
      (expense.name + expense.category + expense.date)
        .toLowerCase()
        .includes(query)
    );

  $("expenseRows").innerHTML = rows.length
    ? rows
        .map(
          (expense) => `
            <tr>
              <td>${safe(expense.name)}</td>
              <td>${safe(expense.category)}</td>
              <td>${safe(expense.date)}</td>
              <td>${fmt(expense.amount)}</td>
              <td>
                <button class="action" data-edit="${expense.id}">Edit</button>
                <button class="action delete" data-del="${expense.id}">Delete</button>
              </td>
            </tr>`
        )
        .join("")
    : '<tr><td colspan="5">No expenses found.</td></tr>';

  $("goals").innerHTML = db.goals.length
    ? db.goals
        .map((goal) => {
          const progress = Math.min(
            100,
            (goal.saved / goal.target) * 100
          );

          return `
            <article class="goal">
              <h3>${safe(goal.name)}</h3>
              <b>${fmt(goal.saved)} / ${fmt(goal.target)}</b>
              <progress max="100" value="${progress}"></progress>
              <p>${Math.round(progress)}% complete · ${fmt(
                Math.max(0, goal.target - goal.saved)
              )} to go</p>
              <button class="action" data-add="${goal.id}">Add savings</button>
              <button class="action delete" data-goaldel="${goal.id}">
                Delete
              </button>
            </article>`;
        })
        .join("")
    : "<p>No savings goals yet.</p>";
}

function show(id) {
  document.querySelectorAll(".page").forEach((page) => {
    page.classList.toggle("hide", page.id !== id);
  });

  const headings = {
    dashboard: "Dashboard",
    expenses: "Expense tracker",
    budget: "My budget",
    savings: "Savings goals",
    tips: "Money tips",
  };

  $("heading").textContent = headings[id];

  document.querySelectorAll("nav a").forEach((link) => {
    link.classList.toggle("active", link.hash === `#${id}`);
  });
}

document.querySelectorAll("nav a").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const id = link.hash.slice(1);

    show(id);
    location.hash = id;
  });
});

$("today").textContent = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
}).format(new Date());

$("expenseDate").value = dateNow();

function reset() {
  $("expenseForm").reset();
  $("expenseId").value = "";
  $("expenseDate").value = dateNow();
  $("formTitle").textContent = "Add an expense";
  $("cancelEdit").classList.add("hide");
}

$("expenseForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const id = $("expenseId").value;
  const item = {
    id: id || String(Date.now()),
    name: $("expenseName").value.trim(),
    amount: Number($("expenseAmount").value),
    category: $("category").value,
    date: $("expenseDate").value,
  };

  if (id) {
    db.expenses = db.expenses.map((expense) =>
      expense.id === id ? item : expense
    );
  } else {
    db.expenses.push(item);
  }

  save();
  reset();
});

$("cancelEdit").onclick = reset;

$("expenseRows").addEventListener("click", (event) => {
  const editId = event.target.dataset.edit;
  const deleteId = event.target.dataset.del;

  if (editId) {
    const expense = db.expenses.find((item) => item.id === editId);

    $("expenseId").value = expense.id;
    $("expenseName").value = expense.name;
    $("expenseAmount").value = expense.amount;
    $("category").value = expense.category;
    $("expenseDate").value = expense.date;
    $("formTitle").textContent = "Edit expense";
    $("cancelEdit").classList.remove("hide");
  }

  if (deleteId && confirm("Delete this expense?")) {
    db.expenses = db.expenses.filter((expense) => expense.id !== deleteId);
    save();
  }
});

$("search").addEventListener("input", render);

$("budgetForm").addEventListener("submit", (event) => {
  event.preventDefault();
  db.budget = Number($("budgetInput").value);
  save();
  alert("Budget saved!");
});

$("goalForm").addEventListener("submit", (event) => {
  event.preventDefault();

  db.goals.push({
    id: String(Date.now()),
    name: $("goalName").value.trim(),
    target: Number($("goalTarget").value),
    saved: Number($("goalSaved").value) || 0,
  });

  $("goalForm").reset();
  $("goalSaved").value = 0;
  save();
});

$("goals").addEventListener("click", (event) => {
  const addId = event.target.dataset.add;
  const deleteId = event.target.dataset.goaldel;

  if (addId) {
    const goal = db.goals.find((item) => item.id === addId);
    const amount = Number(prompt("Amount to add to savings (₱):"));

    if (amount > 0) {
      goal.saved += amount;
      save();
    }
  }

  if (deleteId && confirm("Delete this goal?")) {
    db.goals = db.goals.filter((goal) => goal.id !== deleteId);
    save();
  }
});

if (location.hash && $(location.hash.slice(1))) {
  show(location.hash.slice(1));
}

render();
