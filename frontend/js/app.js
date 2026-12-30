import { api, session } from "./api.js";

const routes = {
  dashboard: "Overview",
  plans: "Workout plans",
  exercises: "Exercise library",
  progress: "Progress tracker",
  appointments: "Appointments",
  nutrition: "Nutrition explorer",
  users: "User management",
  profile: "My profile",
  login: "Sign in",
  register: "Create account",
};
const editorDialog = document.getElementById("editorDialog");
const editorForm = document.getElementById("editorForm");
const keys = [
  "users",
  "workout_plans",
  "exercises",
  "progress_logs",
  "appointments",
  "plan_exercises",
];
let data = Object.fromEntries(keys.map((key) => [key, []]));
let currentRole = session.user()?.role || "client";
let foodResults = [];
let selectedFood = null;
let selectedFoodId = null;
let navSequence = 0;
let foodSearchTimer;
let toastTimer;

const $ = (selector, within = document) => within.querySelector(selector);
const safe = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const title = (value) =>
  String(value || "").replace(/\b\w/g, (x) => x.toUpperCase());
const member = (id) =>
  data.users.find((user) => Number(user.id) === Number(id));
const memberName = (id) => member(id)?.name || "Unassigned";
const currentUser = () => session.user();
const initials = (name) =>
  String(name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();
const formatDate = (date) => {
  const value = String(date ?? "");
  const parsed = new Date(
    value.length === 10 ? `${value}T12:00` : value.replace(" ", "T"),
  );
  return Number.isNaN(parsed.getTime())
    ? String(date)
    : parsed.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};
const localDate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const formatDateTime = (date) =>
  `${formatDate(date)} · ${String(date).replace(" ", "T").split("T")[1]?.slice(0, 5) || "—"}`;
const statsCard = (label, value, icon, footer = "Live data", unit = "") =>
  `<article class="card-ui stat-card"><div class="stat-top"><div class="stat-meta">${safe(label)}</div><div class="stat-icon"><i class="bi ${safe(icon)}"></i></div></div><div><div class="stat-value">${safe(value)}${unit ? ` <small>${safe(unit)}</small>` : ""}</div><span class="stat-growth">${safe(footer)}</span></div></article>`;
const chip = (status) =>
  `<span class="tiny-chip ${status === "pending" ? "gold" : status === "completed" || status === "admin" ? "blue" : status === "cancelled" ? "ash" : ""}">${safe(title(status))}</span>`;
const canModify = (entity, record = null) => {
  const user = currentUser();
  if (!user) return false;
  if (user.role === "admin") return true;
  if (entity === "users") return record?.id === user.id;
  if (entity === "exercises") return user.role === "trainer";
  if (entity === "workout_plans")
    return (
      user.role === "trainer" &&
      (!record || Number(record.trainer_id) === user.id)
    );
  if (entity === "progress_logs")
    return (
      user.role === "client" &&
      (!record || Number(record.client_id) === user.id)
    );
  if (entity === "appointments")
    return !record || Number(record[user.role + "_id"]) === user.id;
  return false;
};
const buttons = (entity, id) => {
  const record = data[entity]?.find((x) => Number(x.id) === Number(id));
  if (!canModify(entity, record)) return "";
  const deleteButton =
    entity === "users" && currentRole !== "admin"
      ? ""
      : `<button class="btn-icon-mini" type="button" data-action="delete" data-entity="${entity}" data-id="${id}" aria-label="Delete"><i class="bi bi-trash3"></i></button>`;
  return `<div class="btn-row"><button class="btn-icon-mini" type="button" data-action="edit" data-entity="${entity}" data-id="${id}" aria-label="Edit"><i class="bi bi-pencil-square"></i></button>${deleteButton}</div>`;
};
async function loadData() {
  const me = await api("/auth/me");
  session.updateUser(me);
  currentRole = me.role;
  const userPath = me.role === "admin" ? "/users" : "/users/directory";
  const [users, plans, exercises, logs, appointments] = await Promise.all([
    api(userPath),
    api("/workout_plans"),
    api("/exercises"),
    api("/progress_logs"),
    api("/appointments"),
  ]);
  data = {
    users,
    workout_plans: plans,
    exercises,
    progress_logs: logs,
    appointments,
    plan_exercises: [],
  };
  const links = await Promise.all(
    plans.map((plan) => api(`/workout-plans/${plan.id}/exercises`)),
  );
  data.plan_exercises = links.flat();
}
function applyRoleUI(route) {
  document.querySelector('[data-route-link="users"]').hidden =
    currentRole !== "admin";
  document
    .querySelectorAll('[data-action="add"][data-entity]')
    .forEach((node) => {
      node.hidden = !canModify(node.dataset.entity);
    });
  const roleName = document.getElementById("authenticatedRole");
  if (roleName)
    roleName.textContent = `${currentUser()?.name || ""} · ${currentRole}`;
}
async function refresh() {
  await loadData();
  render(location.hash.slice(2).split("?")[0] || "dashboard");
}
function toast(message) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("visible"), 3800);
}
function closeMenu() {
  $("#sidebar").classList.remove("open");
  $("#sidebarBackdrop").classList.remove("open");
}

async function navigate() {
  const route = location.hash.slice(2).split("?")[0] || "dashboard";
  if (!Object.hasOwn(routes, route)) {
    location.hash = "#/dashboard";
    return;
  }
  const request = ++navSequence;
  const isAuth = route === "login" || route === "register";
  if (!isAuth && !session.token()) {
    location.hash = "#/login";
    return;
  }
  if (route === "users" && currentRole !== "admin") {
    location.hash = "#/dashboard";
    return;
  }
  $("#appShell").classList.toggle("d-none", isAuth);
  $("#authShell").classList.toggle("d-none", !isAuth);
  $(".topbar-current").textContent = routes[route];
  document.title = `${routes[route]} | FitTrack Connect`;
  document.querySelectorAll("[data-route-link]").forEach((link) => {
    const active = link.dataset.routeLink === route;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  closeMenu();
  const target = isAuth ? $("#authView") : $("#appView");
  target.innerHTML = '<div class="muted" style="padding:35px">Loading…</div>';
  try {
    if (!isAuth) await loadData();
    const response = await fetch(`./views/${route}.html`, {
      cache: "no-store",
    });
    if (!response.ok)
      throw Error(`Could not load the ${route} view (${response.status})`);
    const html = await response.text();
    if (request !== navSequence) return;
    target.innerHTML = html;
    if (!isAuth) {
      render(route);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  } catch (error) {
    if (request !== navSequence) return;
    target.innerHTML = `<section class="card-ui pad-card"><h2>Unable to load data</h2><p class="muted">${safe(error.message)}</p><button class="btn btn-accent" data-action="retry">Retry</button></section>`;
  }
}
function render(route) {
  if (route === "dashboard") renderDashboard();
  if (route === "plans") renderPlans();
  if (route === "exercises") renderExercises();
  if (route === "progress") renderProgress();
  if (route === "appointments") renderAppointments();
  if (route === "users") renderUsers();
  if (route === "nutrition") renderNutrition();
  if (route === "profile") renderProfile();
  const avatar = $(".avatar-circle");
  if (avatar) avatar.textContent = initials(currentUser()?.name);
  applyRoleUI(route);
}
function rerender() {
  render(location.hash.slice(2).split("?")[0] || "dashboard");
}

function renderDashboard() {
  const user = currentUser();
  $("#dashboardGreeting").textContent =
    `${user?.name?.split(" ")[0] || "Athlete"} 👋`;
  const assigned = data.workout_plans;
  const upcoming = data.appointments.filter(
    (item) => item.status !== "completed" && item.status !== "cancelled",
  );
  $("#dashboardStats").innerHTML = [
    statsCard(
      "ACTIVE PLANS",
      assigned.length,
      "bi-journal-check",
      "Your programs",
    ),
    statsCard(
      "EXERCISE LIBRARY",
      data.exercises.length,
      "bi-lightning-charge",
      "Movements ready",
    ),
    statsCard(
      "PROGRESS ENTRIES",
      data.progress_logs.length,
      "bi-graph-up-arrow",
      "Logs recorded",
    ),
    statsCard(
      "UPCOMING SESSIONS",
      upcoming.length,
      "bi-calendar-event",
      "Virtual coaching",
    ),
  ].join("");
  const now = new Date();
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (6 - i));
    return localDate(d);
  });
  const counts = week.map(
    (day) =>
      data.progress_logs.filter(
        (log) => log.log_type === "training" && log.log_date === day,
      ).length,
  );
  const maxCount = Math.max(1, ...counts);
  const values = counts.map((n) =>
    Math.max(n ? 14 : 0, Math.round((n / maxCount) * 100)),
  );
  $("#weeklySessions").textContent =
    `${counts.reduce((a, b) => a + b, 0)} sessions`;
  $("#activityChart").innerHTML = values
    .map(
      (height, i) =>
        `<div class="bar-wrap ${i === 5 ? "highlight" : ""}"><div class="bar-track"><div class="bar-fill" style="height:${height}%" title="Training logs"></div></div><span class="bar-label">${["M", "T", "W", "T", "F", "S", "S"][i]}</span></div>`,
    )
    .join("");
  $("#goalProgress").innerHTML = [
    [
      "Workout sessions",
      Math.min(100, counts.reduce((a, b) => a + b, 0) * 25),
      `${counts.reduce((a, b) => a + b, 0)} logged`,
    ],
    [
      "Hydration logs",
      Math.min(
        100,
        data.progress_logs.filter((x) => x.log_type === "water").length * 20,
      ),
      `${data.progress_logs.filter((x) => x.log_type === "water").length} logged`,
    ],
    [
      "Nutrition logs",
      Math.min(
        100,
        data.progress_logs.filter((x) => x.log_type === "food").length * 20,
      ),
      `${data.progress_logs.filter((x) => x.log_type === "food").length} logged`,
    ],
  ]
    .map(
      ([name, percentage, value]) =>
        `<div class="progress-row"><div class="progress-row-label"><span>${safe(name)}</span><span class="muted">${safe(value)}</span></div><div class="progress"><div class="progress-bar" role="progressbar" style="width:${percentage}%" aria-valuenow="${percentage}" aria-valuemin="0" aria-valuemax="100"></div></div></div>`,
    )
    .join("");
  $("#dashboardPlans").innerHTML = assigned.length
    ? assigned
        .slice(0, 3)
        .map(
          (plan) =>
            `<li class="list-entry"><span class="list-icon"><i class="bi bi-activity"></i></span><div class="flex-fill"><strong>${safe(plan.title)}</strong><small>${safe(plan.focus)} · ${plan.sessions_per_week} days/week</small></div><span class="tiny-chip">Active</span></li>`,
        )
        .join("")
    : '<li class="empty-message">No assigned workout plans yet.</li>';
  $("#dashboardAppointments").innerHTML =
    upcoming
      .slice(0, 3)
      .map(
        (item) =>
          `<li class="list-entry"><span class="list-icon"><i class="bi bi-camera-video"></i></span><div class="flex-fill"><strong>${safe(memberName(item.trainer_id))}</strong><small>${safe(formatDateTime(item.scheduled_at))}</small></div>${chip(item.status)}</li>`,
      )
      .join("") || '<li class="empty-message">No upcoming sessions.</li>';
}
function renderPlans(filter = "") {
  const matches = data.workout_plans.filter((plan) =>
    `${plan.title} ${plan.focus} ${plan.level} ${memberName(plan.client_id)}`
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  $("#plansCount").textContent = `${matches.length} programs available`;
  $("#planCards").innerHTML =
    matches
      .map((plan) => {
        const assigned = data.plan_exercises.filter(
          (link) => link.plan_id === plan.id,
        );
        return `<article class="card-ui plan-tile"><div class="d-flex align-items-center justify-content-between"><span class="plan-tag">${safe(plan.level).toUpperCase()} PROGRAM</span><span class="tiny-chip">${plan.sessions_per_week}× / week</span></div><div><h3>${safe(plan.title)}</h3><p>${safe(plan.notes)}</p></div><div class="d-flex gap-3 flex-wrap" style="font-size:11px;color:#7e8d9c"><span><i class="bi bi-bullseye me-1"></i>${safe(plan.focus)}</span><span><i class="bi bi-lightning-charge me-1"></i>${assigned.length} exercises</span></div><div style="font-size:11px;color:#7c8a9a"><strong style="color:#344358">Coach:</strong> ${safe(memberName(plan.trainer_id))}<br><strong style="color:#344358">Client:</strong> ${safe(memberName(plan.client_id))}</div><p style="font-size:11px;color:#72962d;margin:0"><i class="bi bi-egg-fried me-1"></i>${safe(plan.nutrition_guidance || "No nutrition guidance yet")}</p><div class="plan-footer"><button class="btn btn-soft btn-sm" data-action="assign" data-id="${plan.id}"><i class="bi bi-list-check me-1"></i> ${canModify("workout_plans", plan) ? "Manage" : "View"} exercises</button>${buttons("workout_plans", plan.id)}</div></article>`;
      })
      .join("") ||
    '<div class="card-ui empty-message">No plans match the search.</div>';
}
function renderExercises(filter = "") {
  const matches = data.exercises.filter((ex) =>
    `${ex.name} ${ex.muscle_group} ${ex.equipment}`
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  $("#exercisesCount").textContent = matches.length;
  $("#exerciseCards").innerHTML =
    matches
      .map(
        (ex) =>
          `<article class="card-ui resource-card"><div class="d-flex justify-content-between align-items-start"><span class="resource-icon"><i class="bi ${safe(ex.icon || "bi-lightning-charge")}"></i></span><span class="tiny-chip blue">${safe(ex.difficulty)}</span></div><div><h3>${safe(ex.name)}</h3><p>${safe(ex.description)}</p></div><div class="resource-meta"><span>${safe(ex.muscle_group)} · ${safe(ex.equipment)}</span>${buttons("exercises", ex.id)}</div></article>`,
      )
      .join("") ||
    '<div class="card-ui empty-message">No matching exercises.</div>';
}
function renderProgress() {
  const weightLogs = data.progress_logs.filter(
    (log) => log.log_type === "weight",
  );
  const waterLogs = data.progress_logs.filter(
    (log) => log.log_type === "water",
  );
  const trainingLogs = data.progress_logs.filter(
    (log) => log.log_type === "training",
  );
  const latestWeight = weightLogs
    .filter(
      (log) =>
        currentRole !== "client" || Number(log.client_id) === currentUser()?.id,
    )
    .sort((a, b) => b.log_date.localeCompare(a.log_date))[0];
  $("#progressStats").innerHTML = [
    statsCard(
      "LATEST WEIGHT",
      latestWeight?.value ?? "—",
      "bi-speedometer2",
      "Latest saved value",
      latestWeight?.unit || "",
    ),
    statsCard(
      "HYDRATION ENTRIES",
      waterLogs.length,
      "bi-droplet",
      "Daily water logs",
    ),
    statsCard(
      "TRAINING LOGS",
      trainingLogs.length,
      "bi-activity",
      "Workout events",
    ),
    statsCard(
      "TOTAL ENTRIES",
      data.progress_logs.length,
      "bi-clipboard-data",
      "All metric types",
    ),
  ].join("");
  $("#progressRows").innerHTML =
    [...data.progress_logs]
      .sort((a, b) => b.log_date.localeCompare(a.log_date))
      .map(
        (log) =>
          `<tr><td>${safe(formatDate(log.log_date))}</td><td class="table-primary">${safe(memberName(log.client_id))}</td><td>${chip(log.log_type)}</td><td class="table-primary">${safe(log.value)} ${safe(log.unit)}</td><td class="muted">${safe(log.notes || "—")}</td><td>${buttons("progress_logs", log.id)}</td></tr>`,
      )
      .join("") ||
    '<tr><td colspan="6" class="empty-message">No progress logs yet.</td></tr>';
}
function renderAppointments() {
  $("#appointmentStats").innerHTML = [
    statsCard(
      "ALL APPOINTMENTS",
      data.appointments.length,
      "bi-calendar2-week",
      "Total scheduled",
    ),
    statsCard(
      "CONFIRMED",
      data.appointments.filter((a) => a.status === "confirmed").length,
      "bi-check2-circle",
      "Ready to go",
    ),
    statsCard(
      "PENDING",
      data.appointments.filter((a) => a.status === "pending").length,
      "bi-hourglass-split",
      "Awaiting confirmation",
    ),
    statsCard(
      "COMPLETED",
      data.appointments.filter((a) => a.status === "completed").length,
      "bi-trophy",
      "Previous sessions",
    ),
  ].join("");
  $("#appointmentRows").innerHTML =
    [...data.appointments]
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
      .map(
        (item) =>
          `<tr><td class="table-primary">${safe(formatDateTime(item.scheduled_at))}</td><td>${safe(memberName(item.client_id))}</td><td>${safe(memberName(item.trainer_id))}</td><td>${safe(item.duration_minutes)} min</td><td>${chip(item.status)}</td><td>${buttons("appointments", item.id)}</td></tr>`,
      )
      .join("") ||
    '<tr><td colspan="6" class="empty-message">No appointments yet.</td></tr>';
}
function renderUsers() {
  $("#userStats").innerHTML = [
    statsCard(
      "TOTAL USERS",
      data.users.length,
      "bi-people",
      "Registered accounts",
    ),
    statsCard(
      "CLIENTS",
      data.users.filter((u) => u.role === "client").length,
      "bi-person",
      "Active trainees",
    ),
    statsCard(
      "TRAINERS",
      data.users.filter((u) => u.role === "trainer").length,
      "bi-person-badge",
      "Coaching team",
    ),
    statsCard(
      "ADMINS",
      data.users.filter((u) => u.role === "admin").length,
      "bi-shield-check",
      "Management team",
    ),
  ].join("");
  $("#userRows").innerHTML =
    data.users
      .map(
        (user) =>
          `<tr><td><div class="d-flex gap-2 align-items-center"><span class="avatar-mini">${safe(initials(user.name))}</span><div><div class="table-primary">${safe(user.name)}</div><div class="table-sub">${safe(user.email)}</div></div></div></td><td>${chip(user.role)}</td><td>${safe(formatDate(user.created_at))}</td><td>${buttons("users", user.id)}</td></tr>`,
      )
      .join("") ||
    '<tr><td colspan="4" class="empty-message">No users yet.</td></tr>';
}
function renderProfile() {
  const user = currentUser();
  $("#profileIdentity").innerHTML =
    `<span class="profile-avatar">${safe(initials(user.name))}</span><div><div class="page-eyebrow">YOUR ACCOUNT</div><h2>${safe(user.name)}</h2>${chip(user.role)}</div>`;
  $("#profileData").innerHTML = [
    ["Full name", user.name],
    ["Email", user.email],
    ["Account role", title(user.role)],
    ["Member since", formatDate(user.created_at)],
    ["Account mode", "JWT authenticated"],
  ]
    .map(
      ([field, value]) =>
        `<div class="settings-line"><span>${safe(field)}</span><strong>${safe(value)}</strong></div>`,
    )
    .join("");
}
function renderNutrition() {
  const choices = $("#foodChoices");
  if (!choices) return;
  choices.innerHTML =
    foodResults
      .map(
        (food) =>
          `<button class="food-choice ${food.id === selectedFoodId ? "active" : ""}" data-action="pick-food" data-id="${food.id}" type="button"><span class="food-glyph">🥗</span><span><strong>${safe(food.name)}</strong><small>Spoonacular ingredient</small></span></button>`,
      )
      .join("") ||
    '<div class="empty-message">Search for a food using the search box.</div>';
  $("#foodBigIcon").textContent = "🥗";
  $("#selectedFoodTitle").textContent =
    selectedFood?.name || "Select an ingredient";
  const nutrition = selectedFood?.nutrition || {};
  $("#macroDetails").innerHTML = [
    ["Calories", nutrition.calories_kcal, "kcal"],
    ["Protein", nutrition.protein_g, "g"],
    ["Carbs", nutrition.carbs_g, "g"],
    ["Fat", nutrition.fat_g, "g"],
  ]
    .map(
      ([name, value, unit]) =>
        `<div class="macro-box"><strong>${safe(value == null ? "—" : Math.round(value * 100) / 100)}</strong><span>${safe(name)} (${unit})</span></div>`,
    )
    .join("");
  const logButton = $("#logSelectedFood");
  if (logButton) logButton.hidden = !selectedFood || currentRole !== "client";
}
async function searchFoods(query) {
  if (!query || query.trim().length < 2) {
    foodResults = [];
    selectedFood = null;
    selectedFoodId = null;
    renderNutrition();
    return;
  }
  try {
    const result = await api(
      `/nutrition/search?q=${encodeURIComponent(query.trim())}`,
    );
    if (
      document.querySelector("#foodSearch") &&
      document.querySelector("#foodSearch").value.trim() !== query.trim()
    )
      return;
    foodResults = result.foods || [];
    selectedFood = null;
    selectedFoodId = null;
    renderNutrition();
    if (foodResults[0]) await pickFood(foodResults[0].id);
  } catch (error) {
    toast(error.message);
    foodResults = [];
    selectedFood = null;
    renderNutrition();
  }
}
async function pickFood(id) {
  try {
    const food = await api(
      `/nutrition/ingredients/${id}?amount=100&unit=grams`,
    );
    selectedFood = food;
    selectedFoodId = Number(id);
    renderNutrition();
  } catch (error) {
    toast(error.message);
  }
}

const peopleOptions = (role) =>
  data.users
    .filter((user) => user.role === role)
    .map((user) => ({ value: user.id, label: user.name }));
const fieldsByEntity = {
  users: [
    {
      key: "name",
      label: "Full name",
      required: true,
      maxLength: 100,
    },

    {
      key: "email",
      label: "Email",
      type: "email",
      required: true,
      maxLength: 190,
    },

    {
      key: "role",
      label: "Role",
      options: ["client", "trainer", "admin"],
      required: true,
    },

    {
      key: "password",
      label: "Password (required on create)",
      type: "password",
      minLength: 8,
      maxLength: 100,
    },
  ],
  workout_plans: [
    { key: "title", label: "Plan name", required: true, maxLength: 150 },
    { key: "focus", label: "Focus", required: true, maxLength: 120 },
    {
      key: "level",
      label: "Difficulty",
      options: ["Beginner", "Intermediate", "Advanced", "All levels"],
    },
    {
      key: "sessions_per_week",
      label: "Sessions per week",
      type: "number",
      min: 1,
      max: 7,
      required: true,
    },
    {
      key: "trainer_id",
      label: "Assigned trainer",
      options: () => peopleOptions("trainer"),
      required: true,
    },
    {
      key: "client_id",
      label: "Assigned client",
      options: () => peopleOptions("client"),
      required: true,
    },
    { key: "notes", label: "Training notes", type: "textarea" },
    {
      key: "nutrition_guidance",
      label: "Nutrition / meal guidance",
      type: "textarea",
    },
  ],
  exercises: [
    { key: "name", label: "Exercise name", required: true },
    {
      key: "muscle_group",
      label: "Muscle group",
      options: ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core"],
    },
    { key: "equipment", label: "Equipment" },
    {
      key: "difficulty",
      label: "Difficulty",
      options: ["Beginner", "Intermediate", "Advanced"],
    },
    { key: "description", label: "Coaching notes", type: "textarea" },
  ],
  progress_logs: [
    {
      key: "client_id",
      label: "Client",
      options: () => peopleOptions("client"),
      required: true,
    },
    { key: "log_date", label: "Log date", type: "date", required: true },
    {
      key: "log_type",
      label: "Metric",
      options: ["weight", "water", "training", "food"],
      required: true,
    },
    {
      key: "value",
      label: "Value",
      type: "number",
      min: 0,
      step: "any",
      required: true,
    },
    { key: "unit", label: "Unit (e.g. kg, L, sets, kcal)", required: true },
    { key: "notes", label: "Notes", type: "textarea" },
  ],
  appointments: [
    {
      key: "client_id",
      label: "Client",
      options: () => peopleOptions("client"),
      required: true,
    },
    {
      key: "trainer_id",
      label: "Trainer",
      options: () => peopleOptions("trainer"),
      required: true,
    },
    {
      key: "scheduled_at",
      label: "Start time",
      type: "datetime-local",
      required: true,
    },
    {
      key: "duration_minutes",
      label: "Duration (minutes)",
      type: "number",
      min: 15,
      max: 240,
      required: true,
    },
    {
      key: "status",
      label: "Status",
      options: ["pending", "confirmed", "completed", "cancelled"],
    },
    { key: "meeting_url", label: "Virtual meeting link", type: "url" },
  ],
};
function fieldHtml(field, value) {
  const fieldId = `edit-${field.key}`;

  const required = field.required ? "required" : "";

  const minLength =
    field.minLength === undefined ? "" : `minlength="${field.minLength}"`;

  const maxLength =
    field.maxLength === undefined ? "" : `maxlength="${field.maxLength}"`;

  if (field.options) {
    const options =
      typeof field.options === "function"
        ? field.options()
        : field.options.map((item) => ({ value: item, label: item }));

    return `<label for="${fieldId}">${safe(field.label)}<select id="${fieldId}" class="form-select" name="${field.key}" ${required}>${options.map((item) => `<option value="${safe(item.value)}" ${String(value ?? "") === String(item.value) ? "selected" : ""}>${safe(item.label)}</option>`).join("")}</select></label>`;
  }

  if (field.type === "textarea") {
    return `<label for="${fieldId}">${safe(field.label)}<textarea id="${fieldId}" class="form-control" name="${field.key}" rows="2" ${minLength} ${maxLength} ${required}>${safe(value)}</textarea></label>`;
  }

  return `<label for="${fieldId}">${safe(field.label)}<input id="${fieldId}" class="form-control" name="${field.key}" type="${field.type || "text"}" value="${field.type === "password" ? "" : safe(value)}" ${field.min === undefined ? "" : `min="${field.min}"`} ${field.max === undefined ? "" : `max="${field.max}"`} ${field.step ? `step="${safe(field.step)}"` : ""} ${minLength} ${maxLength} ${required}></label>`;
}
function openEditor(entity, id = null) {
  if (!Object.hasOwn(fieldsByEntity, entity)) return;
  const item =
    data[entity].find((record) => Number(record.id) === Number(id)) || {};
  if (!canModify(entity, id ? item : null))
    return toast("You cannot change this record.");
  editorForm.dataset.entity = entity;
  editorForm.dataset.id = id ?? "";
  editorForm.dataset.mode = "edit";
  $("#editorTitle").textContent =
    `${id ? "Edit" : "Add"} ${entity.replaceAll("_", " ").replace(/s$/, "")}`;
  const prefill = { ...item };
  if (!id && currentRole === "client") prefill.client_id = currentUser().id;
  if (!id && currentRole === "trainer") prefill.trainer_id = currentUser().id;
  if (entity === "appointments" && item.scheduled_at)
    prefill.scheduled_at = item.scheduled_at.replace(" ", "T").slice(0, 16);
  $("#editorFields").innerHTML = fieldsByEntity[entity]
    .map((field) => fieldHtml(field, prefill[field.key]))
    .join("");
  if (entity === "users" && !id) $("#edit-password").required = true;
  if (!id && entity === "progress_logs")
    $("#edit-log_date").value = localDate();
  editorDialog.showModal();
}
function openAssignments(planId) {
  const plan = data.workout_plans.find(
    (record) => Number(record.id) === Number(planId),
  );
  if (!plan) return;
  const editable = canModify("workout_plans", plan);
  editorForm.dataset.entity = "plan_exercises";
  editorForm.dataset.id = planId;
  editorForm.dataset.mode = editable ? "assignment" : "read-only";
  $("#editorTitle").textContent = `Exercises · ${plan.title}`;
  const links = data.plan_exercises.filter(
    (link) => Number(link.plan_id) === planId,
  );
  const rows = data.exercises
    .map((exercise) => {
      const link = links.find(
        (x) => Number(x.exercise_id) === Number(exercise.id),
      );
      const checked = !!link;
      return `<div class="d-flex align-items-center flex-wrap gap-2 mb-2"><label class="d-flex align-items-center gap-2" style="min-width:175px"><input type="checkbox" class="form-check-input m-0" name="exercise" value="${exercise.id}" ${checked ? "checked" : ""} ${editable ? "" : "disabled"}><span>${safe(exercise.name)}</span></label><label>Sets <input type="number" class="form-control form-control-sm" style="width:68px" min="1" max="30" name="sets-${exercise.id}" value="${Number(link?.sets ?? 3)}" ${editable ? "" : "disabled"}></label><label>Reps <input type="number" class="form-control form-control-sm" style="width:80px" min="1" max="1000" name="reps-${exercise.id}" value="${Number(link?.reps ?? 10)}" ${editable ? "" : "disabled"}></label></div>`;
    })
    .join("");
  $("#editorFields").innerHTML = rows || "<p>No exercises are available.</p>";
  const submit = editorForm.querySelector('[type="submit"]');
  submit.hidden = !editable;
  editorDialog.showModal();
}
async function submitEditor() {
  const entity = editorForm.dataset.entity,
    id = Number(editorForm.dataset.id);
  const submit = editorForm.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    if (entity === "plan_exercises") {
      const oldLinks = data.plan_exercises.filter(
        (link) => Number(link.plan_id) === id,
      );
      const selected = [
        ...editorForm.querySelectorAll('[name="exercise"]:checked'),
      ].map((node) => Number(node.value));
      const existing = new Set(oldLinks.map((x) => Number(x.exercise_id)));
      for (const old of oldLinks)
        if (!selected.includes(Number(old.exercise_id))) {
          await api(`/workout-plans/${id}/exercises/${old.exercise_id}`, {
            method: "DELETE",
          });
        }
      for (const exerciseId of selected) {
        const sets = Number(
          editorForm.querySelector(`[name="sets-${exerciseId}"]`).value,
        );
        const reps = Number(
          editorForm.querySelector(`[name="reps-${exerciseId}"]`).value,
        );
        const old = oldLinks.find(
          (link) => Number(link.exercise_id) === exerciseId,
        );
        if (old && Number(old.sets) === sets && Number(old.reps) === reps)
          continue;
        await api(`/workout-plans/${id}/exercises/${exerciseId}`, {
          method: existing.has(exerciseId) ? "PATCH" : "POST",
          body: { sets, reps },
        });
      }
    } else {
      const obj = {};
      const formData = new FormData(editorForm);
      for (const field of fieldsByEntity[entity]) {
        const raw = String(formData.get(field.key) ?? "").trim();
        if (field.key === "password" && id && !raw) continue;
        obj[field.key] =
          (field.type === "number" || field.key.endsWith("_id")) && raw !== ""
            ? Number(raw)
            : raw;
        if (
          raw === "" &&
          !field.required &&
          [
            "notes",
            "nutrition_guidance",
            "description",
            "meeting_url",
          ].includes(field.key)
        )
          obj[field.key] = null;
      }
      if (entity === "users" && currentRole !== "admin") delete obj.role;
      if (entity === "users" && !id && !obj.password)
        throw Error("Password is required.");
      if (entity === "workout_plans" && currentRole === "trainer")
        obj.trainer_id = currentUser().id;
      if (entity === "progress_logs" && currentRole === "client")
        obj.client_id = currentUser().id;
      if (entity === "appointments" && currentRole !== "admin")
        obj[`${currentRole}_id`] = currentUser().id;
      if (entity === "appointments" && obj.scheduled_at)
        obj.scheduled_at = obj.scheduled_at.replace("T", " ") + ":00";
      await api(`/${entity}${id ? `/${id}` : ""}`, {
        method: id ? "PATCH" : "POST",
        body: obj,
      });
    }
    editorDialog.close();
    await refresh();
    toast("Saved to MySQL through the FitTrack API.");
  } catch (error) {
    toast(error.message);
  } finally {
    submit.disabled = false;
  }
}
async function removeRecord(entity, id) {
  const item = data[entity]?.find((record) => Number(record.id) === id);
  if (!item || !canModify(entity, item)) return;
  if (!window.confirm("Delete this record from MySQL?")) return;
  try {
    await api(`/${entity}/${id}`, { method: "DELETE" });
    await refresh();
    toast("Record deleted from MySQL.");
  } catch (error) {
    toast(error.message);
  }
}
function signOut() {
  session.clear();
  currentRole = "client";
  data = Object.fromEntries(keys.map((key) => [key, []]));
  location.hash = "#/login";
  navigate();
}
window.addEventListener("hashchange", navigate);
document.addEventListener("click", async (event) => {
  const node = event.target.closest("[data-action]");
  if (!node) return;
  const action = node.dataset.action;
  if (action === "toggle-menu") {
    $("#sidebar").classList.toggle("open");
    $("#sidebarBackdrop").classList.toggle("open");
  }
  if (action === "close-menu") closeMenu();
  if (action === "close-dialog") editorDialog.close();
  if (action === "logout") signOut();
  if (action === "retry") navigate();
  if (action === "add") openEditor(node.dataset.entity);
  if (action === "edit")
    openEditor(node.dataset.entity, Number(node.dataset.id));
  if (action === "delete")
    await removeRecord(node.dataset.entity, Number(node.dataset.id));
  if (action === "assign") openAssignments(Number(node.dataset.id));
  if (action === "pick-food") await pickFood(Number(node.dataset.id));
  if (action === "log-food") {
    if (!selectedFood || currentRole !== "client") return;
    const nutrients = selectedFood.nutrition || {};
    try {
      await api("/progress_logs", {
        method: "POST",
        body: {
          client_id: currentUser().id,
          log_date: localDate(),
          log_type: "food",
          value: nutrients.calories_kcal ?? 0,
          unit: "kcal",
          external_food_id: String(selectedFood.id),
          notes: `${selectedFood.name} · ${selectedFood.amount} ${selectedFood.unit}`,
          calories_kcal: nutrients.calories_kcal,
          protein_g: nutrients.protein_g,
          carbs_g: nutrients.carbs_g,
          fat_g: nutrients.fat_g,
        },
      });
      toast("Food logged in MySQL.");
    } catch (error) {
      toast(error.message);
    }
  }
});
document.addEventListener("input", (event) => {
  if (event.target.dataset.search === "plans") renderPlans(event.target.value);
  if (event.target.dataset.search === "exercises")
    renderExercises(event.target.value);
  if (event.target.id === "foodSearch") {
    clearTimeout(foodSearchTimer);
    const text = event.target.value;
    foodSearchTimer = setTimeout(() => searchFoods(text), 400);
  }
});
editorForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (editorForm.reportValidity()) void submitEditor();
});
document.addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-auth-form]");
  if (!form) return;
  event.preventDefault();
  if (!form.reportValidity()) return;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    let result;
    if (form.dataset.authForm === "login") {
      result = await api("/auth/login", {
        method: "POST",
        body: {
          email: $("#emailLogin").value.trim(),
          password: $("#passwordLogin").value,
        },
      });
    } else {
      result = await api("/auth/register", {
        method: "POST",
        body: {
          name: $("#registerName").value.trim(),
          email: $("#registerEmail").value.trim(),
          password: $("#registerPassword").value,
        },
      });
    }
    session.save(result);
    currentRole = result.user.role;
    location.hash = "#/dashboard";
    await navigate();
  } catch (error) {
    toast(error.message);
  } finally {
    submit.disabled = false;
  }
});
if (!location.hash) location.hash = session.token() ? "#/dashboard" : "#/login";
else navigate();
