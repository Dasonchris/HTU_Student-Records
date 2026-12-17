/* ==========================================================================
   main.js  -  HTU Student Portal
   Task 6: User registration & login logic.

   Needs storage.js to be loaded first:
     <script src="storage.js"></script>
     <script src="main.js"></script>

   Other teammates can listen for these events instead of editing this file:
     document.addEventListener("htu:login",  e => e.detail.user ...)
     document.addEventListener("htu:logout", ...)
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- Grab elements once ---------- */
  const $ = function (id) { return document.getElementById(id); };

  const authSection  = $("auth");
  const appSection   = $("app");
  const loginForm    = $("login-form");
  const registerForm = $("register-form");
  const loginMsg     = $("login-msg");
  const registerMsg  = $("register-msg");

  /* ---------- Validation rules ---------- */
  // 10 digits (0325080364) OR 8 digits + 1 letter (01223456F)
  const INDEX_PATTERN = /^(\d{10}|\d{8}[A-Za-z])$/;
  // The part before @htu.edu.gh
  const EMAIL_NAME_PATTERN = /^[a-z0-9._-]+$/i;
  const EMAIL_DOMAIN = "@htu.edu.gh";

  const FACULTIES = {
    "Applied Sciences": [
      "BSc Computer Science",
      "BSc Information Technology",
      "BSc Industrial Technology"
    ],
    "Business and Management Studies": [
      "BTech Accounting",
      "BTech Marketing",
      "BTech Human Resource Management"
    ],
    "Engineering": [
      "BTech Electrical and Electronic Engineering",
      "BTech Mechanical Engineering",
      "BTech Civil Engineering"
    ],
    "Built Environment": [
      "BSc Building Technology",
      "BSc Estate Management"
    ]
  };

  const ROLE_LABELS = {
    student: "Student",
    records_officer: "Records Officer",
    lecturer: "Lecturer",
    hod: "Head of Department",
    dean: "Dean",
    admin: "Administrator",
    superadmin: "Superadmin"
  };

  const AUTHORITY_ROLES = ["records_officer", "lecturer", "hod", "dean", "admin", "superadmin"];

  function normalizedRole(user) {
    return user && user.role === "admin" ? "superadmin" : (user ? user.role : "student");
  }

  function isSuperadmin(user) {
    const role = normalizedRole(user);
    return role === "superadmin";
  }

  function isAuthority(user) {
    return AUTHORITY_ROLES.indexOf(normalizedRole(user)) !== -1;
  }

  function getVisibleUsers(currentUser) {
    if (!currentUser) return [];
    if (isSuperadmin(currentUser)) return HTUStorage.getUsers();

    const role = normalizedRole(currentUser);
    if (role === "dean" || role === "records_officer") {
      return HTUStorage.getUsers().filter(function (user) {
        return user.faculty === currentUser.faculty;
      });
    }
    if (role === "hod" || role === "lecturer") {
      return HTUStorage.getUsers().filter(function (user) {
        return user.faculty === currentUser.faculty &&
          (!currentUser.programme || currentUser.programme === "-" || user.programme === currentUser.programme);
      });
    }
    return [];
  }

  /* ---------- Message helpers ---------- */

  // Shows a message in a .msg paragraph. type = "error" or "success".
  function showMsg(el, text, type) {
    el.textContent = text;
    el.classList.remove("msg-error", "msg-success");
    el.classList.add(type === "success" ? "msg-success" : "msg-error");
    el.hidden = false;
  }

  function hideMsg(el) {
    el.textContent = "";
    el.hidden = true;
  }

  // Shows or clears the small red error under one field.
  function setFieldError(id, text) {
    const el = $(id);
    if (!el) return;
    el.textContent = text || "";
    el.hidden = !text;
  }

  function clearRegisterErrors() {
    hideMsg(registerMsg);
    setFieldError("reg-index-error", "");
    setFieldError("reg-email-error", "");
    setFieldError("reg-confirm-error", "");
  }

  /* ---------- Switching between Sign in and Create account ---------- */

  function showForm(which) {
    loginForm.hidden = which !== "login";
    registerForm.hidden = which !== "register";
    hideMsg(loginMsg);
    clearRegisterErrors();
  }

  // Buttons in the HTML use data-show="register" or data-show="login"
  document.querySelectorAll("[data-show]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      showForm(btn.dataset.show);
    });
  });

  /* ---------- Faculty and programme selectors ---------- */

  function populateFaculties() {
    const facultySelect = $("reg-faculty");
    Object.keys(FACULTIES).forEach(function (faculty) {
      const option = document.createElement("option");
      option.value = faculty;
      option.textContent = faculty;
      facultySelect.appendChild(option);
    });
  }

  $("reg-faculty").addEventListener("change", function (event) {
    const programmeSelect = $("reg-programme");
    programmeSelect.innerHTML = '<option value="">Select a programme</option>';

    const programmes = FACULTIES[event.target.value] || [];
    programmes.forEach(function (programme) {
      const option = document.createElement("option");
      option.value = programme;
      option.textContent = programme;
      programmeSelect.appendChild(option);
    });

    programmeSelect.disabled = programmes.length === 0;
  });

  /* ---------- Navigation, theme and mobile sidebar ---------- */

  function renderStudentRecords() {
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser || !isAuthority(currentUser)) return;

    const visibleUsers = getVisibleUsers(currentUser).filter(function (user) {
      return user.role === "student";
    });
    const search = $("records-search").value.trim().toLowerCase();
    const filtered = visibleUsers.filter(function (user) {
      return [user.name, user.indexNumber, user.faculty, user.programme, user.email]
        .join(" ")
        .toLowerCase()
        .includes(search);
    });

    if (isSuperadmin(currentUser)) {
      $("records-scope").textContent = "Superadmin scope: all faculties";
    } else {
      const scope = ROLE_LABELS[normalizedRole(currentUser)] + " scope: " + currentUser.faculty;
      if (["hod", "lecturer"].indexOf(normalizedRole(currentUser)) !== -1 &&
          currentUser.programme && currentUser.programme !== "-") {
        $("records-scope").textContent = scope + " / " + currentUser.programme;
      } else {
        $("records-scope").textContent = scope;
      }
    }

    const body = $("student-records-body");
    body.textContent = "";
    filtered.forEach(function (user) {
      const row = document.createElement("tr");
      [user.name, user.indexNumber, user.faculty, user.programme, user.email].forEach(function (value) {
        const cell = document.createElement("td");
        cell.textContent = value || "-";
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    $("records-empty").hidden = filtered.length !== 0;
  }

  function showView(viewName) {
    const currentUser = HTUAuth.getCurrentUser();
    if ((viewName === "students" || viewName === "summary" || viewName === "admin") &&
        (!currentUser || !isAuthority(currentUser))) {
      showToast("You do not have permission to access this view.", "error");
      viewName = "dashboard";
    }

    document.querySelectorAll(".view").forEach(function (view) {
      view.hidden = view.id !== "view-" + viewName;
    });

    document.querySelectorAll(".nav-link[data-view]").forEach(function (link) {
      link.classList.toggle("active", link.dataset.view === viewName);
    });

    const activeView = $("view-" + viewName);
    if (activeView) {
      $("page-title").textContent = activeView.dataset.title || "Dashboard";
    }

    if (viewName === "admin" && currentUser && isAuthority(currentUser)) {
      renderAdminUsers();
    }
    if (viewName === "students" && currentUser && isAuthority(currentUser)) {
      renderStudentRecords();
    }

    closeSidebar();
  }

  function closeSidebar() {
    $("sidebar").classList.remove("is-open");
    $("sidebar-scrim").hidden = true;
    $("menu-toggle").setAttribute("aria-expanded", "false");
  }

  document.querySelectorAll(".nav-link[data-view]").forEach(function (link) {
    link.addEventListener("click", function () {
      showView(link.dataset.view);
    });
  });

  $("menu-toggle").addEventListener("click", function () {
    const open = !$("sidebar").classList.contains("is-open");
    $("sidebar").classList.toggle("is-open", open);
    $("sidebar-scrim").hidden = !open;
    $("menu-toggle").setAttribute("aria-expanded", String(open));
  });

  $("sidebar-scrim").addEventListener("click", closeSidebar);

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $("theme-label").textContent = theme === "dark" ? "Dark" : "Light";
    localStorage.setItem("htu_student_portal_theme", theme);
  }

  $("theme-toggle").addEventListener("click", function () {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
  });

  function populateDemoData(user) {
    $("kpi-gpa").textContent = "3.72";
    $("kpi-cgpa").textContent = "3.54";
    $("kpi-credits").textContent = "84";
    $("kpi-standing").textContent = "Good";
    $("tr-gpa").textContent = "3.72";
    $("tr-cgpa").textContent = "3.54";

    $("recent-activity").innerHTML =
      "<li>Account is ready for use.</li>" +
      "<li>Signed in as " + user.name + ".</li>";

    $("transcript-body").innerHTML =
      "<tr><td>2025/2026 Semester 1</td><td>CS101</td><td>Introduction to Computing</td><td>3</td><td>A</td><td>4.0</td></tr>" +
      "<tr><td>2025/2026 Semester 1</td><td>MTH101</td><td>Engineering Mathematics</td><td>3</td><td>B+</td><td>3.5</td></tr>";

    $("transactions-body").innerHTML =
      "<tr><td>2026-12-01</td><td>HTU-" + String(user.id).slice(-6) + "</td><td>Academic fees</td><td>0.00</td><td>Pending setup</td></tr>";

    $("notification-list").innerHTML =
      "<li>Welcome to the HTU Student Portal.</li>";
    $("notif-badge").textContent = "1";
    $("notif-badge").hidden = false;
  }

  $("mark-all-read").addEventListener("click", function () {
    $("notif-badge").hidden = true;
    $("notification-empty").hidden = false;
    $("notification-list").innerHTML = "";
  });

  /* ---------- Admin Console ---------- */

  function showToast(message, type) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    if (type === "success") toast.style.borderColor = "var(--color-success)";
    if (type === "error") toast.style.borderColor = "var(--color-danger)";
    $("toast-container").appendChild(toast);
    window.setTimeout(function () { toast.remove(); }, 4000);
  }

  function renderAdminUsers() {
    const currentUser = HTUAuth.getCurrentUser();
    const users = getVisibleUsers(currentUser);
    const search = $("admin-search").value.trim().toLowerCase();
    const visibleUsers = users.filter(function (user) {
      return [user.name, user.indexNumber, user.email, user.faculty, user.programme]
        .join(" ")
        .toLowerCase()
        .includes(search);
    });

    $("admin-total").textContent = users.length;
    $("admin-students").textContent = users.filter(function (user) {
      return user.role === "student";
    }).length;
    $("admin-admins").textContent = users.filter(function (user) {
      return isAuthority(user);
    }).length;

    const body = $("admin-users-body");
    body.textContent = "";

    visibleUsers.forEach(function (user) {
      const row = document.createElement("tr");

      [
        user.name,
        user.indexNumber,
        user.email,
        user.faculty,
        user.programme
      ].forEach(function (value) {
        const cell = document.createElement("td");
        cell.textContent = value || "-";
        row.appendChild(cell);
      });

      const roleCell = document.createElement("td");
      const roleSelect = document.createElement("select");
      roleSelect.className = "admin-role-select";
      roleSelect.setAttribute("aria-label", "Role for " + user.name);

      const availableRoles = isSuperadmin(currentUser)
        ? ["student", "records_officer", "lecturer", "hod", "dean", "superadmin"]
        : [normalizedRole(user)];
      availableRoles.forEach(function (role) {
        const option = document.createElement("option");
        option.value = role;
        option.textContent = ROLE_LABELS[role] || role;
        option.selected = normalizedRole(user) === role;
        roleSelect.appendChild(option);
      });
      roleSelect.disabled = !isSuperadmin(currentUser);

      roleSelect.addEventListener("change", function () {
        if (user.indexNumber === "admin" && roleSelect.value !== "superadmin") {
          roleSelect.value = "superadmin";
          showToast("The default superadmin role cannot be removed.", "error");
          return;
        }
        const currentUser = HTUAuth.getCurrentUser();
        if (currentUser && currentUser.indexNumber === user.indexNumber &&
            roleSelect.value !== "superadmin" && normalizedRole(currentUser) === "superadmin") {
          roleSelect.value = "superadmin";
          showToast("You cannot remove your own superadmin role.", "error");
          return;
        }
        if (HTUStorage.updateUser(user.indexNumber, { role: roleSelect.value })) {
          showToast("Role updated for " + user.name + ".", "success");
          renderAdminUsers();
        } else {
          showToast("Could not update this account.", "error");
        }
      });

      roleCell.appendChild(roleSelect);
      row.appendChild(roleCell);

      const actionCell = document.createElement("td");
      actionCell.className = "admin-actions";

      const resetButton = document.createElement("button");
      resetButton.type = "button";
      resetButton.className = "btn btn-secondary";
      resetButton.textContent = "Reset password";
      resetButton.addEventListener("click", function () {
        resetUserPassword(user);
      });
      resetButton.disabled = !isSuperadmin(HTUAuth.getCurrentUser());

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "btn btn-danger";
      deleteButton.textContent = "Delete";
      deleteButton.disabled = user.indexNumber === "admin" ||
        !isSuperadmin(HTUAuth.getCurrentUser());
      deleteButton.addEventListener("click", function () {
        deleteAdminUser(user);
      });

      actionCell.appendChild(resetButton);
      actionCell.appendChild(deleteButton);
      row.appendChild(actionCell);
      body.appendChild(row);
    });

    $("admin-empty").hidden = visibleUsers.length !== 0;
  }

  async function resetUserPassword(user) {
    if (!isSuperadmin(HTUAuth.getCurrentUser())) {
      showToast("Only a superadmin can reset passwords.", "error");
      return;
    }
    const password = window.prompt("Enter a new password for " + user.name + ":\nAt least 8 characters, with a letter and a number.");
    if (password === null) return;

    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      showToast("Password must be at least 8 characters with a letter and a number.", "error");
      return;
    }

    const fullUser = HTUStorage.findUserByIndex(user.indexNumber);
    if (!fullUser) {
      showToast("Could not find this account.", "error");
      return;
    }

    try {
      const salt = HTUStorage.generateSalt();
      const passwordHash = await HTUStorage.hashPassword(password, salt);
      if (HTUStorage.updateUser(user.indexNumber, { salt: salt, passwordHash: passwordHash })) {
        showToast("Password reset for " + user.name + ".", "success");
      } else {
        showToast("Could not reset the password.", "error");
      }
    } catch (error) {
      showToast(error.message || "Could not reset the password.", "error");
    }
  }

  function deleteAdminUser(user) {
    if (!isSuperadmin(HTUAuth.getCurrentUser())) {
      showToast("Only a superadmin can delete accounts.", "error");
      return;
    }
    if (user.indexNumber === "admin") {
      showToast("The default administrator account cannot be deleted.", "error");
      return;
    }
    if (!window.confirm("Delete " + user.name + "? This cannot be undone.")) return;
    if (HTUStorage.deleteUser(user.indexNumber)) {
      showToast("Deleted " + user.name + ".", "success");
      renderAdminUsers();
    } else {
      showToast("Could not delete this account.", "error");
    }
  }

  $("admin-search").addEventListener("input", renderAdminUsers);
  $("records-search").addEventListener("input", renderStudentRecords);

  /* ---------- Default admin account ----------
     The Admin Console needs at least one admin to log in with.
     Created once, the first time the app runs.
     Username: admin     Password: Admin123   (change it before the demo!)   */
  async function seedAdmin() {
    if (HTUStorage.findUserByIndex("admin")) return;
    const salt = HTUStorage.generateSalt();
    HTUStorage.addUser({
      id: "u_admin",
      name: "System Administrator",
      indexNumber: "admin",
      email: "admin" + EMAIL_DOMAIN,
      faculty: "Administration",
      programme: "-",
      role: "superadmin",
      salt: salt,
      passwordHash: await HTUStorage.hashPassword("Admin123", salt),
      createdAt: new Date().toISOString()
    });
  }

  /* ==========================================================================
     REGISTRATION
     ========================================================================== */

  async function handleRegister(event) {
    event.preventDefault();
    clearRegisterErrors();

    // 1. Read the form values
    const name      = $("reg-name").value.trim();
    const index     = $("reg-index").value.trim();
    const emailName = $("reg-email").value.trim().toLowerCase();
    const facultySel   = $("reg-faculty");
    const programmeSel = $("reg-programme");
    const password  = $("reg-password").value;
    const confirm   = $("reg-confirm").value;

    // 2. Validate. Each check stops at the first problem found.
    let valid = true;

    if (!name || !facultySel.value || !programmeSel.value) {
      showMsg(registerMsg, "Please fill in every field.", "error");
      valid = false;
    }

    if (!INDEX_PATTERN.test(index)) {
      setFieldError("reg-index-error",
        "Use 10 digits (0325080364) or 8 digits and a letter (01223456F).");
      valid = false;
    } else if (HTUStorage.findUserByIndex(index)) {
      setFieldError("reg-index-error", "This index number is already registered.");
      valid = false;
    }

    if (!EMAIL_NAME_PATTERN.test(emailName)) {
      setFieldError("reg-email-error",
        "Enter only the part before @htu.edu.gh (letters, numbers, dots).");
      valid = false;
    } else if (HTUStorage.findUserByEmail(emailName + EMAIL_DOMAIN)) {
      setFieldError("reg-email-error", "This email is already registered.");
      valid = false;
    }

    // At least 8 characters, with a letter and a number
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      showMsg(registerMsg,
        "Password must be at least 8 characters with a letter and a number.", "error");
      valid = false;
    }

    if (password !== confirm) {
      setFieldError("reg-confirm-error", "Passwords do not match.");
      valid = false;
    }

    if (!valid) return;

    // 3. Hash the password. We NEVER store the plain password.
    let salt, passwordHash;
    try {
      salt = HTUStorage.generateSalt();
      passwordHash = await HTUStorage.hashPassword(password, salt);
    } catch (err) {
      showMsg(registerMsg, err.message, "error");
      return;
    }

    // 4. Build the user record and save it
    const saved = HTUStorage.addUser({
      id: "u_" + Date.now(),
      name: name,
      indexNumber: index,
      email: emailName + EMAIL_DOMAIN,
      faculty: facultySel.options[facultySel.selectedIndex].text,
      programme: programmeSel.options[programmeSel.selectedIndex].text,
      role: "student",
      salt: salt,
      passwordHash: passwordHash,
      createdAt: new Date().toISOString()
    });

    if (!saved) {
      showMsg(registerMsg, "Could not save your account. Please try again.", "error");
      return;
    }

    // 5. Success: go to the sign-in form with the index number filled in
    registerForm.reset();
    showForm("login");
    $("login-id").value = index;
    showMsg(loginMsg, "Account created. Please sign in.", "success");
    $("login-password").focus();
  }

  /* ==========================================================================
     LOGIN
     ========================================================================== */

  async function handleLogin(event) {
    event.preventDefault();
    hideMsg(loginMsg);

    const id       = $("login-id").value.trim();
    const password = $("login-password").value;
    const remember = $("login-remember").checked;

    if (!id || !password) {
      showMsg(loginMsg, "Enter your index number and password.", "error");
      return;
    }

    // One generic message for "no such user" and "wrong password",
    // so nobody can use the form to find out which index numbers exist.
    const failMessage = "Incorrect index number/username or password.";

    const user = HTUStorage.findUserByIndex(id);
    if (!user) {
      showMsg(loginMsg, failMessage, "error");
      return;
    }

    try {
      // Hash what was typed with the user's own salt and compare hashes
      const attempt = await HTUStorage.hashPassword(password, user.salt);
      if (attempt !== user.passwordHash) {
        showMsg(loginMsg, failMessage, "error");
        return;
      }
    } catch (err) {
      showMsg(loginMsg, err.message, "error");
      return;
    }

    // Correct: remember the session, then open the app
    HTUStorage.saveSession(user.indexNumber, remember);
    loginForm.reset();
    openApp(user);
  }

  /* ==========================================================================
     SHOWING THE APP / LOGGING OUT
     ========================================================================== */

  // Hides the login screen, shows the portal and fills in the user's details.
  function openApp(user) {
    authSection.hidden = true;
    appSection.hidden = false;

    const firstName = user.name.split(" ")[0];
    const initials = user.name.split(" ")
      .filter(Boolean).slice(0, 2)
      .map(function (w) { return w[0].toUpperCase(); }).join("");

    // Header user chip
    $("user-avatar").textContent = initials || "?";
    $("user-name").textContent = user.name;
    $("user-index").textContent = user.indexNumber;
    $("user-role").textContent = ROLE_LABELS[normalizedRole(user)] || "Student";

    // "Welcome back, ____" (every element with class js-first-name)
    document.querySelectorAll(".js-first-name").forEach(function (el) {
      el.textContent = firstName;
    });

    // Personal Details page
    $("pd-name").textContent      = user.name;
    $("pd-index").textContent     = user.indexNumber;
    $("pd-email").textContent     = user.email;
    $("pd-faculty").textContent   = user.faculty;
    $("pd-programme").textContent = user.programme;
    $("pd-role").textContent      = ROLE_LABELS[normalizedRole(user)] || "Student";

    // Authorities only: student records, academic summary and administration
    const authority = isAuthority(user);
    $("nav-student-records").hidden = !authority;
    $("nav-academic-summary").hidden = !authority;
    $("nav-admin").hidden = !authority;
    populateDemoData(user);
    showView("dashboard");

    // Tell the rest of the app (other teammates' code) that someone logged in
    document.dispatchEvent(new CustomEvent("htu:login", {
      detail: {
        user: {
          id: user.id,
          name: user.name,
          indexNumber: user.indexNumber,
          email: user.email,
          faculty: user.faculty,
          programme: user.programme,
          role: user.role
        }
      }
    }));
  }

  function handleLogout() {
    HTUStorage.clearSession();
    appSection.hidden = true;
    authSection.hidden = false;
    showForm("login");
    document.dispatchEvent(new CustomEvent("htu:logout"));
  }

  /* ==========================================================================
     START-UP
     ========================================================================== */

  async function init() {
    loginForm.addEventListener("submit", handleLogin);
    registerForm.addEventListener("submit", handleRegister);
    $("logout-btn").addEventListener("click", handleLogout);
    populateFaculties();

    const savedTheme = localStorage.getItem("htu_student_portal_theme");
    applyTheme(savedTheme === "dark" ? "dark" : "light");

    try {
      await seedAdmin();
    } catch (err) {
      console.error("Could not create the default admin:", err);
    }

    // If a valid session exists (page refresh, or "Keep me signed in"),
    // skip the login screen. If the user no longer exists, clear it.
    const user = HTUStorage.getCurrentUser();
    if (user) {
      openApp(user);
    } else {
      HTUStorage.clearSession();
    }
  }

  // Make the current user available to teammates: HTUAuth.getCurrentUser()
  window.HTUAuth = { getCurrentUser: HTUStorage.getCurrentUser };

  document.addEventListener("DOMContentLoaded", init);
})();