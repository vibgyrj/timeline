const STORAGE_PREFIX = "devlog.activities.";
let currentUser = null;
let activities = [];
let auth = null;
let db = null;
let unsubscribeActivities = null;

const firebaseConfig = {
  apiKey: "AIzaSyAPGu3340OizGr1X3q9hO85K6Hb3ZhQcSo",
  authDomain: "sts-git.firebaseapp.com",
  projectId: "sts-git",
  storageBucket: "sts-git.firebasestorage.app",
  messagingSenderId: "786606023414",
  appId: "1:786606023414:web:fd2f489d9a31da02a942d7",
};

const activityForm = document.querySelector("#activity-form");
const activityList = document.querySelector("#activity-list");
const emptyState = document.querySelector("#empty-state");
const dateInput = document.querySelector("#activity-date");
const message = document.querySelector("#form-message");
const installBanner = document.querySelector("#install-banner");
const androidDevice = /Android/i.test(navigator.userAgent);
let deferredInstallPrompt = null;

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function activitiesCollection() {
  return db.collection("devlogs").doc(currentUser.uid).collection("activities");
}

async function migrateUserLocalActivities() {
  const key = `${STORAGE_PREFIX}${currentUser.uid}`;
  const stored = localStorage.getItem(key);
  if (!stored) return;

  try {
    const savedActivities = JSON.parse(stored);
    if (!Array.isArray(savedActivities) || savedActivities.length === 0) {
      localStorage.removeItem(key);
      return;
    }

    const batch = db.batch();
    for (const activity of savedActivities) {
      if (!activity || typeof activity.id !== "string") continue;
      batch.set(activitiesCollection().doc(activity.id), {
        date: activity.date,
        workType: activity.workType || "Development",
        description: activity.description,
        hours: activity.hours,
        createdAt: activity.createdAt,
      });
    }
    await batch.commit();
    localStorage.removeItem(key);
  } catch (error) {
    console.error("Could not migrate local activities:", error);
  }
}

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

    const workType = document.createElement("span");
    workType.className = "activity-work-type";
    workType.textContent = activity.workType || "Development";

    const duration = document.createElement("span");
    duration.className = "activity-duration";
    duration.textContent = formatHours(activity.hours);

    details.append(description, workType, duration);

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", `Delete activity: ${activity.description}`);
    deleteButton.addEventListener("click", async () => {
      try {
        await activitiesCollection().doc(activity.id).delete();
      } catch (error) {
        message.textContent = "Could not delete that activity. Please try again.";
        console.error("Activity delete failed:", error);
      }
    });

    item.append(date, details, deleteButton);
    activityList.append(item);
  }
}

function render() {
  renderActivities();
  updateMetrics();
}

activityForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";

  const formData = new FormData(activityForm);
  const date = String(formData.get("date"));
  const workType = String(formData.get("workType"));
  const description = String(formData.get("description")).trim();
  const hours = Number(formData.get("hours"));
  const validWorkTypes = ["Bug Fix", "Development", "Extras"];

  if (!validWorkTypes.includes(workType) || !description || !Number.isFinite(hours) || hours <= 0 || hours > 24) {
    message.textContent = "Enter a description and time between 0.1 and 24 hours.";
    return;
  }

  const submitButton = activityForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    await activitiesCollection().add({
      date,
      workType,
      description,
      hours,
      createdAt: Date.now(),
    });
    activityForm.reset();
    dateInput.value = localDateString();
    message.textContent = "Activity added to your timeline.";
  } catch (error) {
    message.textContent = "Could not save this activity. Please try again.";
    console.error("Activity save failed:", error);
  } finally {
    submitButton.disabled = false;
  }
});

function setAuthMessage(text, isError = false) {
  const authMessage = document.querySelector("#auth-message");
  authMessage.textContent = text;
  authMessage.classList.remove("hidden");
  authMessage.classList.toggle("error", isError);
}

function clearAuthMessage() {
  document.querySelector("#auth-message").classList.add("hidden");
}

const eyeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const eyeOffIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8.1 2 12 2 12s3.6 7 10 7a10.7 10.7 0 0 0 4.2-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
document.querySelectorAll(".password-toggle").forEach((button) => {
  button.innerHTML = eyeIcon;
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.target);
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    button.innerHTML = visible ? eyeOffIcon : eyeIcon;
    button.setAttribute("aria-label", visible ? "Hide password" : "Show password");
    button.setAttribute("aria-pressed", String(visible));
  });
});

function hideInstallBanner() {
  installBanner.classList.add("hidden");
}

if (androidDevice) {
  window.addEventListener("beforeinstallprompt", (event) => {
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    event.preventDefault();
    deferredInstallPrompt = event;
    if (sessionStorage.getItem("my-timeline-install-dismissed") !== "true") {
      installBanner.classList.remove("hidden");
    }
  });

  document.querySelector("#install-button").addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    hideInstallBanner();
  });

  document.querySelector("#dismiss-install-button").addEventListener("click", () => {
    sessionStorage.setItem("my-timeline-install-dismissed", "true");
    hideInstallBanner();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    hideInstallBanner();
  });
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch((error) => {
    console.error("Service worker registration failed:", error);
  });
}

function showSignup(show) {
  document.querySelector("#login-form").classList.toggle("hidden", show);
  document.querySelector("#signup-form").classList.toggle("hidden", !show);
  document.querySelector("#auth-title").textContent = show ? "Create your account" : "Welcome back";
  document.querySelector("#auth-description").textContent = show
    ? "Create an account to save your personal timeline."
    : "Sign in to continue to your timeline.";
  clearAuthMessage();
}

async function signIn(event) {
  event.preventDefault();
  const button = document.querySelector("#login-button");
  button.disabled = true;
  clearAuthMessage();
  try {
    await auth.signInWithEmailAndPassword(
      document.querySelector("#email").value.trim(),
      document.querySelector("#password").value,
    );
  } catch (error) {
    const invalidCredential =
      error.code === "auth/invalid-credential" ||
      error.code === "auth/user-not-found" ||
      error.code === "auth/wrong-password";
    setAuthMessage(
      invalidCredential
        ? "Invalid email or password."
        : `${error.code || "Sign-in failed"}: ${error.message || "Check the email and password."}`,
      true,
    );
  } finally {
    button.disabled = false;
  }
}

async function signUp(event) {
  event.preventDefault();
  const button = document.querySelector("#signup-button");
  const email = document.querySelector("#signup-email").value.trim();
  const password = document.querySelector("#signup-password").value;
  const confirmPassword = document.querySelector("#confirm-password").value;
  button.disabled = true;
  clearAuthMessage();

  if (password !== confirmPassword) {
    setAuthMessage("Passwords do not match.", true);
    button.disabled = false;
    return;
  }

  try {
    await auth.createUserWithEmailAndPassword(email, password);
  } catch (error) {
    let text = `${error.code || "Sign-up failed"}: ${error.message || "Could not create account."}`;
    if (error.code === "auth/email-already-in-use") text = "An account already exists for this email.";
    if (error.code === "auth/invalid-email") text = "Enter a valid email address.";
    if (error.code === "auth/weak-password") text = "Password must be at least 6 characters.";
    setAuthMessage(text, true);
  } finally {
    button.disabled = false;
  }
}

async function signInWithGoogle() {
  const button = document.querySelector("#google-signin-button");
  button.disabled = true;
  clearAuthMessage();
  try {
    await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
  } catch (error) {
    let text = `${error.code || "Google sign-in failed"}: ${error.message || "Please try again."}`;
    if (error.code === "auth/popup-blocked") text = "Your browser blocked sign-in. Allow popups and try again.";
    if (error.code === "auth/popup-closed-by-user") text = "Google sign-in was closed before completion.";
    if (error.code === "auth/unauthorized-domain") text = "This site is not authorized for Google sign-in.";
    if (error.code === "auth/account-exists-with-different-credential") {
      text = "An account already uses this email with another sign-in method.";
    }
    setAuthMessage(text, true);
  } finally {
    button.disabled = false;
  }
}

async function resetPassword() {
  const signupVisible =
    !document.querySelector("#signup-form").classList.contains("hidden");
  const emailInput = signupVisible
    ? document.querySelector("#signup-email")
    : document.querySelector("#email");
  const email = emailInput.value.trim();
  clearAuthMessage();
  if (!email) {
    setAuthMessage("Enter your email address first.", true);
    return;
  }
  try {
    await auth.sendPasswordResetEmail(email);
    setAuthMessage("Password reset email sent. Check your inbox.");
  } catch (error) {
    setAuthMessage(
      error.code === "auth/invalid-email"
        ? "Enter a valid email address."
        : "Could not send the password reset email.",
      true,
    );
  }
}

try {
  firebase.initializeApp(firebaseConfig);
  auth = firebase.auth();
  db = firebase.firestore();

  document.querySelector("#login-form").addEventListener("submit", signIn);
  document.querySelector("#signup-form").addEventListener("submit", signUp);
  document.querySelector("#google-signin-button").addEventListener("click", signInWithGoogle);
  document.querySelector("#forgot-password-button").addEventListener("click", resetPassword);
  document.querySelector("#show-signup-button").addEventListener("click", () => showSignup(true));
  document.querySelector("#show-login-button").addEventListener("click", () => showSignup(false));
  document.querySelector("#logout-button").addEventListener("click", () => auth.signOut());

  auth.onAuthStateChanged((user) => {
    currentUser = user;
    if (user) {
      document.querySelector("#login-view").classList.add("hidden");
      document.querySelector("#app-view").classList.remove("hidden");
      document.querySelector("#user-display").textContent = user.email || "Signed in";
      if (unsubscribeActivities) unsubscribeActivities();

      migrateUserLocalActivities().finally(() => {
        unsubscribeActivities = activitiesCollection().onSnapshot(
          (snapshot) => {
            activities = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
            render();
          },
          (error) => {
            console.error("Could not load activities:", error);
            setAuthMessage("Could not load your timeline. Check Firestore access and try again.", true);
          },
        );
      });
    } else {
      if (unsubscribeActivities) unsubscribeActivities();
      unsubscribeActivities = null;
      activities = [];
      document.querySelector("#app-view").classList.add("hidden");
      document.querySelector("#login-view").classList.remove("hidden");
      showSignup(false);
      document.querySelector("#password").value = "";
    }
  });
} catch (error) {
  document.querySelector("#login-view").classList.remove("hidden");
  document.querySelector("#show-signup-button").addEventListener("click", () => showSignup(true));
  document.querySelector("#show-login-button").addEventListener("click", () => showSignup(false));
  setAuthMessage(`Firebase setup failed: ${error.message || error}`, true);
}
