document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const signupContainer = document.getElementById("signup-container");
  const messageDiv = document.getElementById("message");
  const userMenuButton = document.getElementById("user-menu-button");
  const loginModal = document.getElementById("login-modal");
  const closeLogin = document.getElementById("close-login");
  const loginForm = document.getElementById("login-form");
  const loginMessage = document.getElementById("login-message");

  let token = sessionStorage.getItem("teacherToken");
  let teacherName = sessionStorage.getItem("teacherName");

  function authHeaders(extra = {}) {
    return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
  }

  function showMessage(element, text, className) {
    element.textContent = text;
    element.className = `message ${className}`;
    element.classList.remove("hidden");
  }

  function updateAdminMode() {
    const loggedIn = Boolean(token);
    signupContainer.classList.toggle("hidden", !loggedIn);
    userMenuButton.textContent = loggedIn ? "🚪" : "👤";
    userMenuButton.setAttribute("aria-label", loggedIn ? `Log out ${teacherName}` : "Teacher login");
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();
      activitiesList.innerHTML = "";
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";
        const spotsLeft = details.max_participants - details.participants.length;
        const participantsHTML = details.participants.length
          ? `<div class="participants-section">
              <h5>Participants:</h5>
              <ul class="participants-list">
                ${details.participants.map((email) => `
                  <li>
                    <span class="participant-email">${email}</span>
                    ${token ? `<button class="delete-btn" data-activity="${name}" data-email="${email}">❌</button>` : ""}
                  </li>`).join("")}
              </ul>
            </div>`
          : "<p><em>No participants yet</em></p>";

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">${participantsHTML}</div>`;
        activitiesList.appendChild(activityCard);

        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });
      updateAdminMode();
    } catch (error) {
      activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      console.error(error);
    }
  }

  async function handleUnregister(event) {
    const button = event.target;
    const activity = button.dataset.activity;
    const email = button.dataset.email;
    const response = await fetch(
      `/activities/${encodeURIComponent(activity)}/unregister?email=${encodeURIComponent(email)}`,
      { method: "DELETE", headers: authHeaders() }
    );
    const result = await response.json();
    if (response.ok) {
      showMessage(messageDiv, result.message, "success");
      fetchActivities();
    } else {
      showMessage(messageDiv, result.detail || "An error occurred", "error");
    }
  }

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;
    const response = await fetch(
      `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
      { method: "POST", headers: authHeaders() }
    );
    const result = await response.json();
    if (response.ok) {
      showMessage(messageDiv, result.message, "success");
      signupForm.reset();
      fetchActivities();
    } else {
      showMessage(messageDiv, result.detail || "An error occurred", "error");
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const response = await fetch("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: document.getElementById("username").value,
        password: document.getElementById("password").value
      })
    });
    const result = await response.json();
    if (response.ok) {
      token = result.token;
      teacherName = result.username;
      sessionStorage.setItem("teacherToken", token);
      sessionStorage.setItem("teacherName", teacherName);
      loginModal.classList.add("hidden");
      loginForm.reset();
      updateAdminMode();
      fetchActivities();
    } else {
      showMessage(loginMessage, result.detail || "Login failed", "error");
    }
  });

  userMenuButton.addEventListener("click", async () => {
    if (token) {
      await fetch("/auth/logout", { method: "POST", headers: authHeaders() });
      token = null;
      teacherName = null;
      sessionStorage.removeItem("teacherToken");
      sessionStorage.removeItem("teacherName");
      updateAdminMode();
      fetchActivities();
    } else {
      loginModal.classList.remove("hidden");
      document.getElementById("username").focus();
    }
  });

  closeLogin.addEventListener("click", () => loginModal.classList.add("hidden"));
  loginModal.addEventListener("click", (event) => {
    if (event.target === loginModal) loginModal.classList.add("hidden");
  });

  updateAdminMode();
  fetchActivities();
});
