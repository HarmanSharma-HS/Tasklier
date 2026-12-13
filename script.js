const appCard = document.getElementById('app-card');
const themeButtons = document.querySelectorAll('.theme-btn');
const taskForm = document.getElementById('task-form');
const taskInput = document.getElementById('task-input');
const priorityInput = document.getElementById('priority-input');
const dateInput = document.getElementById('date-input');
const categoryInput = document.getElementById('category-input');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const filterButtons = document.querySelectorAll('.filter-btn');
const taskList = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const emptyStateTitle = document.getElementById('empty-state-title');
const emptyStateDescription = document.getElementById('empty-state-description');
const emptyStateAddBtn = document.getElementById('empty-state-add-btn');
const taskCounter = document.getElementById('task-counter');
const clearCompletedBtn = document.getElementById('clear-completed-btn');

const proBadgeBtn = document.getElementById('pro-badge-btn');
const proStatusText = document.getElementById('pro-status-text');
const proFocusBar = document.getElementById('pro-focus-bar');
const proModal = document.getElementById('pro-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const planCards = document.querySelectorAll('.plan-card');
const activateProBtn = document.getElementById('activate-pro-btn');
const timerDisplay = document.getElementById('timer-display');
const timerModeBtn = document.getElementById('timer-mode-btn');
const timerToggleBtn = document.getElementById('timer-toggle-btn');
const timerResetBtn = document.getElementById('timer-reset-btn');
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importInput = document.getElementById('import-input');
const taskInsights = document.getElementById('task-insights');

let tasks = JSON.parse(localStorage.getItem('ios_tasks_v1')) || [];
let isPro = localStorage.getItem('ios_pro_unlocked') === 'true';
let selectedPlan = '11';
let currentFilter = 'all';
let currentSort = 'newest';
let searchQuery = '';

const timerDurations = { focus: 25 * 60, break: 5 * 60 };
let timerMode = 'focus';
let secondsLeft = timerDurations[timerMode];
let timerInterval = null;

const priorityWeights = { high: 3, medium: 2, low: 1 };

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('ios_theme', theme);
  themeButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.setTheme === theme);
  });
}

themeButtons.forEach((btn) => {
  btn.addEventListener('click', () => applyTheme(btn.dataset.setTheme));
});

applyTheme(localStorage.getItem('ios_theme') || 'light');

appCard.addEventListener('mousemove', (e) => {
  if (window.innerWidth < 768) return;
  const rect = appCard.getBoundingClientRect();
  const rotateX = (((e.clientY - rect.top) - rect.height / 2) / (rect.height / 2)) * -2;
  const rotateY = (((e.clientX - rect.left) - rect.width / 2) / (rect.width / 2)) * 2;
  appCard.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
});

appCard.addEventListener('mouseleave', () => {
  appCard.style.transform = 'rotateX(0deg) rotateY(0deg)';
});

function syncProUI() {
  if (isPro) {
    proBadgeBtn.classList.add('is-pro');
    proStatusText.textContent = 'Pro Active';
    proFocusBar.classList.remove('hidden');
  }
}

proBadgeBtn.addEventListener('click', () => {
  proModal.classList.remove('hidden');
});

closeModalBtn.addEventListener('click', () => {
  proModal.classList.add('hidden');
});

planCards.forEach((card) => {
  card.addEventListener('click', () => {
    planCards.forEach((c) => c.classList.remove('selected'));
    card.classList.add('selected');
    selectedPlan = card.dataset.plan;
    activateProBtn.textContent = `Activate Demo Pass (₹${selectedPlan})`;
  });
});

activateProBtn.addEventListener('click', () => {
  isPro = true;
  localStorage.setItem('ios_pro_unlocked', 'true');
  syncProUI();
  proModal.classList.add('hidden');
  renderTasks();
});

function updateTimerText() {
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const modeLabel = timerMode === 'focus' ? 'Focus' : 'Break';
  timerDisplay.textContent = `${mins}:${secs} ${modeLabel}`;
}

function setTimerMode(mode) {
  clearInterval(timerInterval);
  timerInterval = null;
  timerMode = mode;
  secondsLeft = timerDurations[timerMode];
  timerToggleBtn.textContent = 'Start';
  timerModeBtn.textContent = timerMode === 'focus' ? 'Break' : 'Focus';
  timerModeBtn.title = `Switch to ${timerMode === 'focus' ? 'break' : 'focus'} timer`;
  updateTimerText();
}

timerModeBtn.addEventListener('click', () => {
  setTimerMode(timerMode === 'focus' ? 'break' : 'focus');
});

timerToggleBtn.addEventListener('click', () => {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    timerToggleBtn.textContent = 'Start';
  } else {
    timerToggleBtn.textContent = 'Pause';
    timerInterval = setInterval(() => {
      if (secondsLeft > 0) {
        secondsLeft--;
        updateTimerText();
      } else {
        clearInterval(timerInterval);
        timerInterval = null;
        timerToggleBtn.textContent = 'Done';
      }
    }, 1000);
  }
});

timerResetBtn.addEventListener('click', () => {
  clearInterval(timerInterval);
  timerInterval = null;
  secondsLeft = timerDurations[timerMode];
  timerToggleBtn.textContent = 'Start';
  updateTimerText();
});

exportBtn.addEventListener('click', () => {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(tasks, null, 2));
  const link = document.createElement('a');
  link.setAttribute('href', dataStr);
  link.setAttribute('download', 'tasklier-backup.json');
  document.body.appendChild(link);
  link.click();
  link.remove();
});

function normalizeImportedTasks(importedTasks) {
  if (!Array.isArray(importedTasks)) return null;

  const ids = new Set();
  const normalizedTasks = [];
  for (const task of importedTasks) {
    if (
      !task ||
      typeof task !== 'object' ||
      Array.isArray(task) ||
      !Number.isSafeInteger(task.id) ||
      typeof task.text !== 'string' ||
      !task.text.trim() ||
      !['low', 'medium', 'high'].includes(task.priority) ||
      (task.dueDate !== undefined && typeof task.dueDate !== 'string') ||
      (task.category !== undefined && typeof task.category !== 'string') ||
      (task.completed !== undefined && typeof task.completed !== 'boolean') ||
      (task.pinned !== undefined && typeof task.pinned !== 'boolean') ||
      ids.has(task.id)
    ) {
      return null;
    }

    ids.add(task.id);
    normalizedTasks.push({
      id: task.id,
      text: task.text,
      priority: task.priority,
      dueDate: task.dueDate || '',
      category: task.category || 'Personal',
      completed: task.completed === true,
      pinned: task.pinned === true,
    });
  }

  return normalizedTasks;
}

importBtn.addEventListener('click', () => importInput.click());

importInput.addEventListener('change', async () => {
  const file = importInput.files[0];
  if (!file) return;

  let parsedTasks;
  try {
    parsedTasks = JSON.parse(await file.text());
  } catch {
    window.alert('Could not read this backup. Please choose a valid task JSON file.');
    importInput.value = '';
    return;
  }

  const importedTasks = normalizeImportedTasks(parsedTasks);
  if (importedTasks === null) {
    window.alert('This file is not a valid Tasklier backup.');
    importInput.value = '';
    return;
  }

  const shouldImport = window.confirm(
    `Replace your current tasks with ${importedTasks.length} imported tasks?`,
  );
  importInput.value = '';
  if (!shouldImport) return;

  tasks = importedTasks;
  saveTasks();
  renderTasks();
});

syncProUI();

function saveTasks() {
  localStorage.setItem('ios_tasks_v1', JSON.stringify(tasks));
}

function createSVG(pathMarkup) {
  const svg = document.createElementNS('http://w3.org', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.2');
  svg.classList.add('icon');
  svg.innerHTML = pathMarkup;
  return svg;
}

function renderTasks() {
  const today = getLocalDateString();
  let filtered = tasks.filter((t) => {
    const overdue = isTaskOverdue(t, today);
    const matchFilter =
      currentFilter === 'all' ||
      (currentFilter === 'active' && !t.completed) ||
      (currentFilter === 'today' && !t.completed && t.dueDate === today) ||
      (currentFilter === 'overdue' && overdue) ||
      (currentFilter === 'completed' && t.completed);
    const matchSearch = t.text.toLowerCase().includes(searchQuery.toLowerCase());
    return matchFilter && matchSearch;
  });

  filtered.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (currentSort === 'priority') return priorityWeights[b.priority] - priorityWeights[a.priority];
    if (currentSort === 'dueDate') {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    return b.id - a.id;
  });

  taskList.innerHTML = '';
  emptyState.classList.toggle('hidden', filtered.length > 0);
  const emptyStateMessages = {
    all: ['Ready when you are', 'Add your first task to make a plan.'],
    active: ['No active tasks', 'You have finished everything on your list.'],
    today: ['Nothing due today', 'Enjoy the breathing room.'],
    overdue: ['You are all caught up', 'There are no overdue tasks.'],
    completed: ['No completed tasks yet', 'Finished tasks will appear here.'],
    search: ['No matching tasks', 'Try a different search.'],
  };
  const messageKey = searchQuery ? 'search' : currentFilter;
  const [emptyTitle, emptyDescription] = emptyStateMessages[messageKey];
  emptyStateTitle.textContent = emptyTitle;
  emptyStateDescription.textContent = emptyDescription;
  emptyStateAddBtn.classList.toggle(
    'hidden',
    tasks.length > 0 || currentFilter !== 'all' || Boolean(searchQuery),
  );

  filtered.forEach((task) => {
    const li = document.createElement('li');
    li.className = `task-item ${task.completed ? 'completed' : ''}`;
    li.dataset.id = task.id;

    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'ios-check';
    checkBtn.appendChild(createSVG('<polyline points="20 6 9 17 4 12"/>'));

    const details = document.createElement('div');
    details.className = 'task-details';

    const title = document.createElement('span');
    title.className = 'task-title';
    title.textContent = (task.pinned ? '📌 ' : '') + task.text;

    const meta = document.createElement('div');
    meta.className = 'task-meta';

    const badge = document.createElement('span');
    badge.className = `badge ${task.priority}`;
    badge.textContent = task.priority;
    meta.appendChild(badge);

    if (!task.completed && task.dueDate) {
      if (task.dueDate === today) {
        const dueTodayBadge = document.createElement('span');
        dueTodayBadge.className = 'badge due-status';
        dueTodayBadge.textContent = 'Due today';
        meta.appendChild(dueTodayBadge);
      } else if (isTaskOverdue(task, today)) {
        const overdueBadge = document.createElement('span');
        overdueBadge.className = 'badge overdue';
        overdueBadge.textContent = 'Overdue';
        meta.appendChild(overdueBadge);
      }
    }

    const catSpan = document.createElement('span');
    catSpan.textContent = task.category || 'Personal';
    meta.appendChild(catSpan);

    if (task.dueDate) {
      const dateSpan = document.createElement('span');
      dateSpan.textContent = `• ${task.dueDate}`;
      meta.appendChild(dateSpan);
    }

    details.appendChild(title);
    details.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'task-actions';

    if (isPro) {
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'icon-btn pin-btn';
      pinBtn.title = 'Pin Task';
      pinBtn.appendChild(createSVG('<path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>'));
      actions.appendChild(pinBtn);
    }

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'icon-btn edit-btn';
    editBtn.title = 'Edit';
    editBtn.appendChild(createSVG('<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>'));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'icon-btn delete-btn';
    deleteBtn.title = 'Delete';
    deleteBtn.appendChild(createSVG('<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'));

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    li.appendChild(checkBtn);
    li.appendChild(details);
    li.appendChild(actions);
    taskList.appendChild(li);
  });

  const left = tasks.filter((t) => !t.completed).length;
  taskCounter.textContent = `${left} remaining`;
  taskInsights.textContent = `${tasks.length - left} completed · ${left} remaining`;
}

function getLocalDateString(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function isTaskOverdue(task, today) {
  return Boolean(!task.completed && task.dueDate && task.dueDate < today);
}

taskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = taskInput.value.trim();
  if (!text) return;

  tasks.push({
    id: Date.now(),
    text,
    priority: priorityInput.value,
    dueDate: dateInput.value,
    category: categoryInput.value,
    completed: false,
    pinned: false,
  });

  saveTasks();
  renderTasks();
  taskInput.value = '';
  dateInput.value = '';
});

taskList.addEventListener('click', (e) => {
  const item = e.target.closest('.task-item');
  if (!item) return;
  const id = Number(item.dataset.id);

  if (e.target.closest('.ios-check')) {
    tasks = tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t));
    saveTasks();
    renderTasks();
  }

  if (e.target.closest('.pin-btn')) {
    tasks = tasks.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t));
    saveTasks();
    renderTasks();
  }

  if (e.target.closest('.edit-btn')) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    const updated = prompt('Edit Reminder:', task.text);
    if (updated !== null && updated.trim()) {
      task.text = updated.trim();
      saveTasks();
      renderTasks();
    }
  }

  if (e.target.closest('.delete-btn')) {
    tasks = tasks.filter((t) => t.id !== id);
    saveTasks();
    renderTasks();
  }
});

searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderTasks();
});

sortSelect.addEventListener('change', (e) => {
  currentSort = e.target.value;
  renderTasks();
});

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.filter;
    filterButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderTasks();
  });
});

clearCompletedBtn.addEventListener('click', () => {
  tasks = tasks.filter((t) => !t.completed);
  saveTasks();
  renderTasks();
});

emptyStateAddBtn.addEventListener('click', () => taskInput.focus());

document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || !proModal.classList.contains('hidden')) {
    return;
  }

  const activeElement = document.activeElement;
  const isEditing =
    activeElement.isContentEditable ||
    ['INPUT', 'SELECT', 'TEXTAREA'].includes(activeElement.tagName);

  if (isEditing) return;

  if (event.key === '/') {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key.toLowerCase() === 'n') {
    event.preventDefault();
    taskInput.focus();
  }
});

renderTasks();
