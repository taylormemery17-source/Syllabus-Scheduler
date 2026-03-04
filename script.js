const STORAGE_KEY = "syllabusSchedulerAssignments_v1";

const form = document.getElementById("assignmentForm");
const resetBtn = document.getElementById("resetBtn");
const clearAllBtn = document.getElementById("clearAllBtn");
const exportCsvBtn = document.getElementById("exportCsvBtn");

const next7List = document.getElementById("next7List");
const allList = document.getElementById("allList");
const next7Count = document.getElementById("next7Count");

const searchInput = document.getElementById("search");
const sortSelect = document.getElementById("sort");

const editDialog = document.getElementById("editDialog");
const editForm = document.getElementById("editForm");
const cancelEditBtn = document.getElementById("cancelEditBtn");

const titleEl = document.getElementById("title");
const courseEl = document.getElementById("course");
const dueDateEl = document.getElementById("dueDate");
const priorityEl = document.getElementById("priority");
const notesEl = document.getElementById("notes");

const editIdEl = document.getElementById("editId");
const editTitleEl = document.getElementById("editTitle");
const editCourseEl = document.getElementById("editCourse");
const editDueDateEl = document.getElementById("editDueDate");
const editPriorityEl = document.getElementById("editPriority");
const editNotesEl = document.getElementById("editNotes");

let assignments = loadAssignments();

function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function loadAssignments() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAssignments() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(assignments));
}

function toISODateString(date) {
  // date -> YYYY-MM-DD in local time
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseISODate(iso) {
  // Treat as local date (avoid timezone shifting)
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function daysUntil(iso) {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const due = parseISODate(iso);
  const diffMs = due - start;
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

function priorityRank(p) {
  if (p === "High") return 3;
  if (p === "Medium") return 2;
  return 1;
}

function formatDueLabel(iso) {
  const n = daysUntil(iso);
  if (n < 0) return `Overdue by ${Math.abs(n)} day(s)`;
  if (n === 0) return "Due today";
  if (n === 1) return "Due tomorrow";
  return `Due in ${n} day(s)`;
}

function escapeHtml(s) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function filteredAndSorted() {
  const q = searchInput.value.trim().toLowerCase();

  let list = assignments.filter(a => {
    if (!q) return true;
    const hay = `${a.title} ${a.course} ${a.priority} ${a.notes}`.toLowerCase();
    return hay.includes(q);
  });

  const sort = sortSelect.value;

  list.sort((a, b) => {
    if (sort === "dueAsc") return parseISODate(a.dueDate) - parseISODate(b.dueDate);
    if (sort === "dueDesc") return parseISODate(b.dueDate) - parseISODate(a.dueDate);
    if (sort === "priorityDesc") return priorityRank(b.priority) - priorityRank(a.priority);
    if (sort === "courseAsc") return (a.course || "").localeCompare(b.course || "");
    return 0;
  });

  return list;
}

function render() {
  // Next 7 days list: due today through +7 (and also show overdue separately? keep simple: include overdue + next 7)
  const upcoming = assignments
    .slice()
    .sort((a, b) => parseISODate(a.dueDate) - parseISODate(b.dueDate))
    .filter(a => daysUntil(a.dueDate) <= 7);

  next7Count.textContent = String(upcoming.length);

  next7List.innerHTML = upcoming.length ? upcoming.map(renderItem).join("") : `No upcoming deadlines.`;
  next7List.classList.toggle("empty", upcoming.length === 0);

  const all = filteredAndSorted();
  allList.innerHTML = all.length ? all.map(renderItem).join("") : `Add your first assignment above.`;
  allList.classList.toggle("empty", all.length === 0);

  wireItemButtons();
}

function renderItem(a) {
  const badgeClass = a.priority.toLowerCase();
  const dueMsg = formatDueLabel(a.dueDate);

  const course = a.course ? `<span class="badge">${escapeHtml(a.course)}</span>` : "";
  const priority = `<span class="badge ${badgeClass}">${escapeHtml(a.priority)}</span>`;
  const due = `<span class="badge">${escapeHtml(a.dueDate)} • ${escapeHtml(dueMsg)}</span>`;

  const notes = a.notes
    ? `<div class="meta"><span>${escapeHtml(a.notes)}</span></div>`
    : "";

  return `
    <div class="item" data-id="${a.id}">
      <div class="item-top">
        <div>
          <h3>${escapeHtml(a.title)}</h3>
          <div class="meta">${course}${priority}${due}</div>
        </div>
        <div class="item-actions">
          <button class="smallbtn" data-action="edit">Edit</button>
          <button class="smallbtn danger" data-action="delete">Delete</button>
        </div>
      </div>
      ${notes}
    </div>
  `;
}

function wireItemButtons() {
  document.querySelectorAll(".item button").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const action = e.currentTarget.dataset.action;
      const itemEl = e.currentTarget.closest(".item");
      const id = itemEl.dataset.id;
      if (action === "delete") deleteAssignment(id);
      if (action === "edit") openEdit(id);
    });
  });
}

function addAssignment(data) {
  assignments.push({
    id: uid(),
    title: data.title.trim(),
    course: data.course.trim(),
    dueDate: data.dueDate,
    priority: data.priority,
    notes: data.notes.trim(),
    createdAt: Date.now()
  });
  saveAssignments();
  render();
}

function deleteAssignment(id) {
  assignments = assignments.filter(a => a.id !== id);
  saveAssignments();
  render();
}

function openEdit(id) {
  const a = assignments.find(x => x.id === id);
  if (!a) return;

  editIdEl.value = a.id;
  editTitleEl.value = a.title;
  editCourseEl.value = a.course || "";
  editDueDateEl.value = a.dueDate;
  editPriorityEl.value = a.priority;
  editNotesEl.value = a.notes || "";

  editDialog.showModal();
}

function closeEdit() {
  editDialog.close();
}

function updateAssignment(id, updated) {
  const idx = assignments.findIndex(a => a.id === id);
  if (idx === -1) return;
  assignments[idx] = { ...assignments[idx], ...updated };
  saveAssignments();
  render();
}

function exportCSV() {
  const headers = ["title", "course", "dueDate", "priority", "notes"];
  const rows = filteredAndSorted().map(a => [
    a.title, a.course, a.dueDate, a.priority, a.notes
  ]);

  const escapeCSV = (val) => {
    const s = String(val ?? "");
    // wrap if contains comma, quote, or newline
    if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
    return s;
  };

  const csv = [headers.join(","), ...rows.map(r => r.map(escapeCSV).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "syllabus-scheduler.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Events
form.addEventListener("submit", (e) => {
  e.preventDefault();
  addAssignment({
    title: titleEl.value,
    course: courseEl.value,
    dueDate: dueDateEl.value,
    priority: priorityEl.value,
    notes: notesEl.value
  });
  form.reset();
});

resetBtn.addEventListener("click", () => form.reset());

clearAllBtn.addEventListener("click", () => {
  const ok = confirm("Clear all assignments? This can't be undone.");
  if (!ok) return;
  assignments = [];
  saveAssignments();
  render();
});

exportCsvBtn.addEventListener("click", exportCSV);

searchInput.addEventListener("input", render);
sortSelect.addEventListener("change", render);

cancelEditBtn.addEventListener("click", closeEdit);

editForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const id = editIdEl.value;
  updateAssignment(id, {
    title: editTitleEl.value.trim(),
    course: editCourseEl.value.trim(),
    dueDate: editDueDateEl.value,
    priority: editPriorityEl.value,
    notes: editNotesEl.value.trim()
  });
  closeEdit();
});

// Init: default due date to today for convenience
dueDateEl.value = toISODateString(new Date());
render();
