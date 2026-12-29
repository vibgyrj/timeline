const STORAGE_KEY = "devlog.activities";
const activityForm = document.querySelector("#activity-form");
const activityList = document.querySelector("#activity-list");
const emptyState = document.querySelector("#empty-state");
const dateInput = document.querySelector("#activity-date");
const message = document.querySelector("#form-message");

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function readActivities() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return [];

  const activities = JSON.parse(stored);
  if (!Array.isArray(activities)) {
    throw new Error("Saved activities have an unexpected format.");
  }
  return activities;
}

let activities = readActivities();
dateInput.value = localDateString();

function formatHours(hours) {
  return `${Number(hours.toFixed(1))}h`;
}

function formatDate(dateString) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${dateString}T00:00:00Z`));
}

function saveActivities() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(activities));
}

function updateMetrics() {
  const totalHours = activities.reduce((total, activity) => total + activity.hours, 0);
  const activeDates = new Set(activities.map((activity) => activity.date));
  const activeDayCount = activeDates.size;

  document.querySelector("#total-time").textContent = formatHours(totalHours);
  document.querySelector("#activity-count").textContent = String(activities.length);
  document.querySelector("#active-days").textContent = String(activeDayCount);
  document.querySelector("#daily-average").textContent = formatHours(
    activeDayCount ? totalHours / activeDayCount : 0,
  );
  document.querySelector("#timeline-count").textContent =
    `${activities.length} ${activities.length === 1 ? "entry" : "entries"}`;
}

function renderActivities() {
  activityList.replaceChildren();
  emptyState.hidden = activities.length > 0;

  const sortedActivities = [...activities].sort(
    (first, second) => second.date.localeCompare(first.date) || second.createdAt - first.createdAt,
  );

  for (const activity of sortedActivities) {
    const item = document.createElement("article");
    item.className = "activity";

    const date = document.createElement("time");
    date.className = "activity-date";
    date.dateTime = activity.date;
    date.textContent = formatDate(activity.date);

    const details = document.createElement("div");
    const description = document.createElement("p");
    description.className = "activity-description";
    description.textContent = activity.description;

    const duration = document.createElement("span");
    duration.className = "activity-duration";
    duration.textContent = formatHours(activity.hours);

    details.append(description, duration);

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", `Delete activity: ${activity.description}`);
    deleteButton.addEventListener("click", () => {
      activities = activities.filter((entry) => entry.id !== activity.id);
      saveActivities();
      render();
    });

    item.append(date, details, deleteButton);
    activityList.append(item);
  }
}

function render() {
  renderActivities();
  updateMetrics();
}

activityForm.addEventListener("submit", (event) => {
  event.preventDefault();
  message.textContent = "";

  const formData = new FormData(activityForm);
  const date = String(formData.get("date"));
  const description = String(formData.get("description")).trim();
  const hours = Number(formData.get("hours"));

  if (!description || !Number.isFinite(hours) || hours <= 0 || hours > 24) {
    message.textContent = "Enter a description and time between 0.1 and 24 hours.";
    return;
  }

  activities.push({
    id: crypto.randomUUID(),
    date,
    description,
    hours,
    createdAt: Date.now(),
  });
  saveActivities();
  activityForm.reset();
  dateInput.value = localDateString();
  message.textContent = "Activity added to your timeline.";
  render();
});

render();
