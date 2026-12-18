/* ==========================================================================
   script.js  -  HTU Student Portal
   Needs storage.js to be loaded first:
     <script src="js/storage.js"></script>
     <script src="js/script.js"></script>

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

  const AUDIT_LOG_KEY = "htu_student_portal_audit_log";
  const LECTURER_DETAIL_ACCESS_KEY = "htu_student_portal_lecturer_detail_access";
  const ACADEMIC_REQUESTS_KEY = "htu_student_portal_academic_requests";

  /* ---------- Validation rules ---------- */
  const STUDENT_INDEX_PREFIX = "0325080";
  const STUDENT_INDEX_PATTERN = /^0325080\d{3}$/;
  const EMAIL_DOMAIN = "@htu.edu.gh";
  let activeStudentCourses = [];
  let activeStudentRecord = null;
  const ACADEMIC_RESULTS_KEY = "htu_student_portal_result_submissions";

  function isValidStudentIndex(index) {
    return STUDENT_INDEX_PATTERN.test(index) && Number(index.slice(-3)) <= 100;
  }

  function isValidPassword(password) {
    return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
  }

  function getNextStudentIndex() {
    for (let serial = 0; serial <= 100; serial += 1) {
      const index = STUDENT_INDEX_PREFIX + String(serial).padStart(3, "0");
      if (!HTUStorage.findUserByIndex(index)) return index;
    }
    return null;
  }

  function getStudentEmail(indexNumber) {
    return String(indexNumber).trim().toLowerCase() + EMAIL_DOMAIN;
  }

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

  const DEMO_COURSEWORK = [
    { level: 100, semester: 1, code: "CSC101", title: "Introduction to Computing", credits: 3, grade: "A", gradePoint: 4.0 },
    { level: 100, semester: 1, code: "CSC103", title: "Programming Fundamentals", credits: 3, grade: "B+", gradePoint: 3.5 },
    { level: 100, semester: 1, code: "MTH101", title: "Mathematics for Computing", credits: 3, grade: "A-", gradePoint: 3.7 },
    { level: 100, semester: 2, code: "CSC102", title: "Structured Programming", credits: 3, grade: "A-", gradePoint: 3.7 },
    { level: 100, semester: 2, code: "STA101", title: "Introduction to Statistics", credits: 3, grade: "B+", gradePoint: 3.5 },
    { level: 100, semester: 2, code: "COM101", title: "Communication Skills", credits: 3, grade: "A", gradePoint: 4.0 },
    { level: 200, semester: 1, code: "CSC201", title: "Data Structures and Algorithms", credits: 3, grade: "B+", gradePoint: 3.5 },
    { level: 200, semester: 1, code: "CSC203", title: "Object-Oriented Programming", credits: 3, grade: "A", gradePoint: 4.0 },
    { level: 200, semester: 1, code: "MTH201", title: "Discrete Mathematics", credits: 3, grade: "B", gradePoint: 3.0 },
    { level: 200, semester: 2, code: "CSC202", title: "Database Systems", credits: 3, grade: "A-", gradePoint: 3.7 },
    { level: 200, semester: 2, code: "CSC204", title: "Computer Architecture", credits: 3, grade: "B+", gradePoint: 3.5 },
    { level: 200, semester: 2, code: "CSC206", title: "Web Technologies", credits: 3, grade: "A", gradePoint: 4.0 },
    { level: 300, semester: 1, code: "CSC301", title: "Operating Systems", credits: 3, grade: "A", gradePoint: 4.0 },
    { level: 300, semester: 1, code: "CSC303", title: "Software Engineering", credits: 3, grade: "A-", gradePoint: 3.7 },
    { level: 300, semester: 1, code: "CSC305", title: "Computer Networks", credits: 3, grade: "B+", gradePoint: 3.5 },
    { level: 300, semester: 2, code: "CSC302", title: "Artificial Intelligence", credits: 3, grade: "B", gradePoint: 3.0 },
    { level: 300, semester: 2, code: "CSC304", title: "Information Systems", credits: 3, grade: "A", gradePoint: 4.0 },
    { level: 300, semester: 2, code: "CSC306", title: "Information Security", credits: 3, grade: "B+", gradePoint: 3.5 },
    { level: 400, semester: 1, code: "CSC401", title: "Cloud Computing", credits: 3, grade: "A", gradePoint: 4.0 },
    { level: 400, semester: 1, code: "CSC403", title: "Research Methods", credits: 3, grade: "A-", gradePoint: 3.7 },
    { level: 400, semester: 1, code: "CSC405", title: "Project Management", credits: 3, grade: "B+", gradePoint: 3.5 },
    { level: 400, semester: 2, code: "CSC402", title: "Final Year Project", credits: 6, grade: "A", gradePoint: 4.0 },
    { level: 400, semester: 2, code: "CSC404", title: "Mobile Application Development", credits: 3, grade: "A-", gradePoint: 3.7 },
    { level: 400, semester: 2, code: "CSC406", title: "Professional Practice", credits: 3, grade: "B+", gradePoint: 3.5 }
  ].map(function (course) {
    return Object.assign({ published: true }, course);
  });

  const DEMO_STUDENTS = [
    {
      name: "Ama Serwaa Mensah",
      indexNumber: "0325080000",
      previousIndexNumber: "0326001001",
      demoPassword: "mQ7#fV2pK9",
      level: 100,
      startYear: 2026,
      payments: [
        { date: "2026-09-12", reference: "HTU-PAY-260101", description: "2026/2027 tuition", amount: 4200, status: "Paid" },
        { date: "2026-09-13", reference: "HTU-PAY-260102", description: "SRC and facility fees", amount: 350, status: "Paid" }
      ],
      activity: ["Completed Level 100, Semester 1 and 2.", "Tuition payment received."],
      notifications: ["Welcome to HTU. Your Semester 1 registration is confirmed."]
    },
    {
      name: "Kojo Asare",
      indexNumber: "0325080001",
      previousIndexNumber: "0325001002",
      demoPassword: "T4!xR8cL2a",
      level: 200,
      startYear: 2025,
      payments: [
        { date: "2026-09-08", reference: "HTU-PAY-260203", description: "2026/2027 tuition", amount: 3900, status: "Paid" },
        { date: "2026-09-08", reference: "HTU-PAY-260204", description: "Laboratory and facility fees", amount: 500, status: "Pending" }
      ],
      activity: ["Advanced to Level 200.", "Semester 1 and 2 results are available."],
      notifications: ["Your laboratory and facility fee is awaiting payment."]
    },
    {
      name: "Esi Nyarko",
      indexNumber: "0325080002",
      previousIndexNumber: "0324001003",
      demoPassword: "N6@pW3yH9s",
      level: 300,
      startYear: 2024,
      payments: [
        { date: "2026-09-05", reference: "HTU-PAY-260305", description: "2026/2027 tuition", amount: 4100, status: "Paid" },
        { date: "2026-09-06", reference: "HTU-PAY-260306", description: "ICT and facility fees", amount: 450, status: "Paid" }
      ],
      activity: ["Advanced to Level 300.", "Semester 1 and 2 results are available."],
      notifications: ["Your Semester 1 results are ready to view."]
    },
    {
      name: "Nana Kofi Arthur",
      indexNumber: "0325080003",
      previousIndexNumber: "0323001004",
      demoPassword: "gB5!zK2nQ8",
      level: 400,
      startYear: 2023,
      payments: [
        { date: "2026-09-02", reference: "HTU-PAY-260407", description: "2026/2027 tuition", amount: 4300, status: "Paid" },
        { date: "2026-09-04", reference: "HTU-PAY-260408", description: "Final year project fee", amount: 800, status: "Pending" }
      ],
      activity: ["Advanced to Level 400.", "Semester 1 and 2 results are available."],
      notifications: ["Remember to submit your final year project proposal."]
    }
  ];

  const ROLE_LABELS = {
    student: "Student",
    alumni: "Alumni",
    records_officer: "Records Officer",
    lecturer: "Lecturer",
    hod: "Head of Department",
    dean: "Dean",
    academic_affairs_officer: "Academic Affairs Officer",
    registrar: "Registrar",
    vice_chancellor: "Vice-Chancellor / Management",
    finance_officer: "Finance Officer",
    external_verifier: "External Transcript Verifier",
    admin: "Administrator",
    superadmin: "Superadmin"
  };

  const AUTHORITY_ROLES = [
    "records_officer",
    "lecturer",
    "hod",
    "dean",
    "academic_affairs_officer",
    "registrar",
    "vice_chancellor",
    "finance_officer",
    "admin",
    "superadmin"
  ];

  function canViewStudentRecords(user) {
    return !!user && [
      "records_officer",
      "lecturer",
      "hod",
      "dean",
      "academic_affairs_officer",
      "registrar",
      "superadmin"
    ].indexOf(normalizedRole(user)) !== -1;
  }

  function canViewAcademicSummary(user) {
    return !!user && [
      "superadmin",
      "vice_chancellor",
      "registrar",
      "academic_affairs_officer",
      "hod",
      "dean"
    ].indexOf(normalizedRole(user)) !== -1;
  }

  function canManageAcademicRequests(user) {
    return !!user && [
      "superadmin",
      "registrar",
      "academic_affairs_officer",
      "records_officer"
    ].indexOf(normalizedRole(user)) !== -1;
  }

  function canManageTranscriptPayments(user) {
    return !!user && ["superadmin", "finance_officer"].indexOf(normalizedRole(user)) !== -1;
  }

  function canViewAcademicRequests(user) {
    return !!user && (
      canManageAcademicRequests(user) ||
      canManageTranscriptPayments(user) ||
      ["student", "alumni"].indexOf(normalizedRole(user)) !== -1
    );
  }

  function canSubmitGrades(user) {
    return !!user && normalizedRole(user) === "lecturer";
  }

  function canApproveGrades(user) {
    return !!user && [
      "superadmin",
      "registrar",
      "academic_affairs_officer",
      "hod"
    ].indexOf(normalizedRole(user)) !== -1;
  }

  function canReviewGradeSubmission(user, submission) {
    if (!canApproveGrades(user) || !submission) return false;
    const role = normalizedRole(user);
    if (["superadmin", "registrar", "academic_affairs_officer"].indexOf(role) !== -1) {
      return true;
    }
    return getVisibleUsers(user).some(function (student) {
      return student.role === "student" && student.indexNumber === submission.studentIndex;
    });
  }

  function normalizedRole(user) {
    return user && user.role === "admin" ? "superadmin" : (user ? user.role : "student");
  }

  function isSuperadmin(user) {
    return normalizedRole(user) === "superadmin";
  }

  function hasLecturerDetailAccess() {
    return localStorage.getItem(LECTURER_DETAIL_ACCESS_KEY) === "true";
  }

  function isAuthority(user) {
    return AUTHORITY_ROLES.indexOf(normalizedRole(user)) !== -1;
  }

  function getVisibleUsers(currentUser) {
    if (!currentUser) return [];
    if (isSuperadmin(currentUser)) return HTUStorage.getUsers();

    const role = normalizedRole(currentUser);
    if (role === "registrar" || role === "academic_affairs_officer") {
      return HTUStorage.getUsers();
    }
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

  $("reg-index").addEventListener("input", function () {
    const index = this.value.trim();
    $("reg-email").value = isValidStudentIndex(index) ? index : "";
  });

  /* ---------- Navigation, theme and mobile sidebar ---------- */
  function renderStudentRecords() {
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser || !isAuthority(currentUser)) return;
    const lecturer = normalizedRole(currentUser) === "lecturer";
    const lecturerHasDetails = lecturer && hasLecturerDetailAccess();

    const visibleUsers = getVisibleUsers(currentUser).filter(function (user) {
      return user.role === "student";
    });
    document.querySelectorAll('#student-records-table [data-student-col="faculty"]').forEach(function (cell) {
      cell.hidden = lecturer;
    });
    document.querySelectorAll('#student-records-table [data-student-col="email"]').forEach(function (cell) {
      cell.hidden = lecturer && !lecturerHasDetails;
    });

    const search = $("records-search").value.trim().toLowerCase();
    const filtered = visibleUsers.filter(function (user) {
      const searchableFields = [
        user.name,
        user.indexNumber,
        user.programme,
        user.level ? "level " + user.level : "",
        user.studentStatus
      ];
      if (!lecturer) searchableFields.push(user.faculty);
      if (!lecturer || lecturerHasDetails) searchableFields.push(user.email);
      return searchableFields.join(" ").toLowerCase().includes(search);
    });

    if (isSuperadmin(currentUser)) {
      $("records-scope").textContent = "Superadmin scope: all faculties";
    } else if (lecturer) {
      const scope = "Lecturer scope: " + currentUser.faculty +
        (currentUser.programme && currentUser.programme !== "-" ? " / " + currentUser.programme : "");
      $("records-scope").textContent = scope + (lecturerHasDetails
        ? " (extended details enabled by superadmin)"
        : " (limited student details)");
    } else if (["registrar", "academic_affairs_officer"].indexOf(normalizedRole(currentUser)) !== -1) {
      $("records-scope").textContent = "University-wide student records";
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
      const columns = [
        { key: "name", value: user.name },
        { key: "index", value: user.indexNumber },
        { key: "faculty", value: user.faculty },
        { key: "programme", value: user.programme },
        { key: "email", value: user.email },
        { key: "level", value: user.level ? "Level " + user.level : "-" },
        { key: "status", value: user.studentStatus || "-" }
      ];
      columns.forEach(function (column) {
        const cell = document.createElement("td");
        const restrictedColumn = lecturer &&
          (column.key === "faculty" || (column.key === "email" && !lecturerHasDetails));
        cell.textContent = restrictedColumn ? "" : (column.value || "-");
        if (column.key === "faculty" || column.key === "email") {
          cell.dataset.studentCol = column.key;
          cell.hidden = column.key === "faculty" ? lecturer : lecturer && !lecturerHasDetails;
        }
        row.appendChild(cell);
      });

      const detailsCell = document.createElement("td");
      const detailsButton = document.createElement("button");
      detailsButton.type = "button";
      detailsButton.className = "btn btn-secondary record-detail-button";
      detailsButton.textContent = "View details";
      detailsButton.setAttribute("aria-label", "View details for " + user.name);
      detailsButton.addEventListener("click", function () {
        showStudentDetails(user);
      });
      detailsCell.appendChild(detailsButton);
      row.appendChild(detailsCell);
      body.appendChild(row);
    });
    $("records-empty").hidden = filtered.length !== 0;
    clearStudentDetails();
  }

  function showView(viewName) {
    const currentUser = HTUAuth.getCurrentUser();
    const role = currentUser ? normalizedRole(currentUser) : "";
    if (role === "external_verifier" && viewName !== "verification") {
      showToast("External verifiers can only access transcript verification.", "error");
      viewName = "verification";
    }
    if (viewName === "students" && !canViewStudentRecords(currentUser)) {
      showToast("You do not have permission to access student records.", "error");
      viewName = "dashboard";
    }
    if (viewName === "summary" && !canViewAcademicSummary(currentUser)) {
      showToast("You do not have permission to access academic summaries.", "error");
      viewName = "dashboard";
    }
    if (viewName === "admin" && (!currentUser || !isSuperadmin(currentUser))) {
      showToast("The Admin Console is available to superadmins only.", "error");
      viewName = "dashboard";
    }
    if (viewName === "requests" && !canViewAcademicRequests(currentUser)) {
      showToast("You do not have permission to access academic applications.", "error");
      viewName = "dashboard";
    }
    if (viewName === "grades" && !canSubmitGrades(currentUser)) {
      showToast("Only lecturers can submit student results.", "error");
      viewName = "dashboard";
    }
    if (viewName === "approvals" && !canApproveGrades(currentUser)) {
      showToast("Only authorized academic officers can approve results.", "error");
      viewName = "dashboard";
    }
    if (viewName === "verification" &&
        role !== "external_verifier" && role !== "superadmin") {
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

    if (viewName === "admin" && currentUser && isSuperadmin(currentUser)) {
      renderAdminUsers();
    }
    if (viewName === "students" && currentUser && canViewStudentRecords(currentUser)) {
      renderStudentRecords();
    }
    if (viewName === "requests" && currentUser) renderAcademicRequests();
    if (viewName === "grades" && currentUser) populateGradeSubmissionForm();
    if (viewName === "approvals" && currentUser) renderGradeApprovals();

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

  function getStudentCoursework(student) {
    const seededCourses = DEMO_COURSEWORK.filter(function (course) {
      return course.published && course.level <= student.level;
    }).map(function (course) {
      const academicYearStart = student.startYear + course.level / 100 - 1;
      return Object.assign({}, course, {
        studentIndex: student.indexNumber,
        term: academicYearStart + "/" + (academicYearStart + 1) + " Semester " + course.semester
      });
    });
    const publishedSubmissions = getAcademicResultSubmissions().filter(function (result) {
      return result.studentIndex === student.indexNumber && result.status === "Published";
    });
    return seededCourses.concat(publishedSubmissions).sort(function (first, second) {
      return first.level - second.level || first.semester - second.semester;
    });
  }

  function calculateGpa(courses) {
    const credits = courses.reduce(function (total, course) {
      return total + course.credits;
    }, 0);
    const points = courses.reduce(function (total, course) {
      return total + course.credits * course.gradePoint;
    }, 0);
    return credits ? (points / credits).toFixed(2) : "-";
  }

  function getCurrentSemesterCourses() {
    if (!activeStudentRecord) return [];
    return activeStudentCourses.filter(function (course) {
      return course.level === activeStudentRecord.level && course.semester === 2;
    });
  }

  function renderTranscriptCourses() {
    const selectedTerm = $("semester-filter").value;
    const visibleCourses = selectedTerm === "all"
      ? activeStudentCourses
      : activeStudentCourses.filter(function (course) {
        return course.term === selectedTerm;
      });
    replaceTableRows($("transcript-body"), visibleCourses.map(function (course) {
      return [
        course.term,
        course.code,
        course.title,
        course.credits,
        course.grade,
        course.gradePoint.toFixed(1)
      ];
    }));
    $("tr-gpa").textContent = selectedTerm === "all"
      ? calculateGpa(getCurrentSemesterCourses())
      : calculateGpa(visibleCourses);
    $("tr-cgpa").textContent = calculateGpa(activeStudentCourses);
    $("transcript-empty").hidden = visibleCourses.length !== 0;
  }

  function populateAcademicSelectors(courses) {
    const terms = Array.from(new Set(courses.map(function (course) {
      return course.term;
    })));
    const filter = $("semester-filter");
    const correctionSemester = $("correction-semester");
    filter.innerHTML = '<option value="all">Complete academic history</option>';
    correctionSemester.textContent = "";
    terms.forEach(function (term) {
      const filterOption = document.createElement("option");
      filterOption.value = term;
      filterOption.textContent = term;
      filter.appendChild(filterOption);

      const correctionOption = document.createElement("option");
      correctionOption.value = term;
      correctionOption.textContent = term;
      correctionSemester.appendChild(correctionOption);
    });
    updateCorrectionCourseOptions();
  }

  function updateCorrectionCourseOptions() {
    const term = $("correction-semester").value;
    const courses = activeStudentCourses.filter(function (course) {
      return course.term === term;
    });
    const courseSelect = $("correction-course");
    courseSelect.textContent = "";
    courses.forEach(function (course) {
      const option = document.createElement("option");
      option.value = course.term + "|" + course.code;
      option.textContent = course.code + " — " + course.title;
      courseSelect.appendChild(option);
    });
    courseSelect.disabled = courses.length === 0;
  }

  function replaceTableRows(tableBody, rows) {
    tableBody.textContent = "";
    rows.forEach(function (values) {
      const row = document.createElement("tr");
      values.forEach(function (value) {
        const cell = document.createElement("td");
        cell.textContent = String(value);
        row.appendChild(cell);
      });
      tableBody.appendChild(row);
    });
  }

  function replaceList(list, items) {
    list.textContent = "";
    items.forEach(function (item) {
      const row = document.createElement("li");
      row.textContent = item;
      list.appendChild(row);
    });
  }

  function clearStudentDetails() {
    $("student-detail-panel").hidden = true;
    $("student-detail-email").textContent = "-";
    $("student-detail-gpa").textContent = "-";
    $("student-detail-cgpa").textContent = "-";
    replaceTableRows($("student-detail-transcript"), []);
    replaceTableRows($("student-detail-payments"), []);
    $("student-detail-transcript-empty").hidden = false;
    $("student-detail-payments-empty").hidden = false;
  }

  function populateDemoData(user) {
    const student = DEMO_STUDENTS.find(function (item) {
      return "demo_" + item.indexNumber === user.id;
    });
    const courses = student ? getStudentCoursework(student) : [];
    activeStudentCourses = courses;
    activeStudentRecord = student;
    populateAcademicSelectors(courses);
    renderTranscriptCourses();
    const currentSemesterCourses = getCurrentSemesterCourses();
    const gpa = calculateGpa(currentSemesterCourses);
    const cgpa = calculateGpa(courses);
    const credits = courses.reduce(function (total, course) {
      return total + course.credits;
    }, 0);
    const notifications = student ? student.notifications : [];
    const payments = student ? student.payments : [];

    $("kpi-gpa").textContent = gpa;
    $("kpi-cgpa").textContent = cgpa;
    $("kpi-credits").textContent = student ? String(credits) : "-";
    $("kpi-registered-credits").textContent = student
      ? String(currentSemesterCourses.reduce(function (total, course) {
        return total + course.credits;
      }, 0))
      : "-";
    $("kpi-level").textContent = user.level ? "Level " + user.level : "-";
    $("kpi-standing").textContent = student ? (Number(cgpa) >= 2 ? "Good" : "At Risk") : "-";
    $("kpi-status").textContent = user.studentStatus || (user.role === "student" ? "Enrolled" : "-");

    replaceList($("recent-activity"), student
      ? student.activity
      : ["No academic activity is available for this account.", "Signed in as " + user.name + "."]);
    replaceTableRows($("transactions-body"), payments.map(function (payment) {
      return [
        payment.date,
        payment.reference,
        payment.description,
        payment.amount.toFixed(2),
        payment.status
      ];
    }));

    $("transcript-empty").hidden = courses.length !== 0;
    $("payments-empty").hidden = payments.length !== 0;
    replaceList($("notification-list"), notifications);
    $("notif-badge").textContent = String(notifications.length);
    $("notif-badge").hidden = notifications.length === 0;
    $("notification-empty").hidden = notifications.length !== 0;
  }

  function getAcademicRequests() {
    try {
      const saved = localStorage.getItem(ACADEMIC_REQUESTS_KEY);
      const requests = saved ? JSON.parse(saved) : [];
      return Array.isArray(requests) ? requests : [];
    } catch (error) {
      console.error("Could not read academic applications:", error);
      return [];
    }
  }

  function saveAcademicRequests(requests) {
    try {
      localStorage.setItem(ACADEMIC_REQUESTS_KEY, JSON.stringify(requests));
      return true;
    } catch (error) {
      console.error("Could not save academic applications:", error);
      return false;
    }
  }

  function makeReference(prefix) {
    const bytes = new Uint8Array(6);
    window.crypto.getRandomValues(bytes);
    const suffix = Array.from(bytes).map(function (byte) {
      return byte.toString(16).padStart(2, "0");
    }).join("").toUpperCase();
    return prefix + "-" + suffix;
  }

  function submitAcademicRequest(kind, details) {
    const user = HTUAuth.getCurrentUser();
    if (!user || !["student", "alumni"].includes(normalizedRole(user))) {
      showToast("Sign in as a student or alumni to submit an application.", "error");
      return false;
    }
    if (kind === "transcript" && !activeStudentCourses.length) {
      showToast("An official transcript request needs published academic results.", "error");
      return false;
    }

    const request = {
      reference: makeReference(kind === "transcript" ? "TR" : "CR"),
      kind: kind,
      studentIndex: user.indexNumber,
      studentName: user.name,
      programme: user.programme || "-",
      submittedAt: new Date().toISOString(),
      status: "Submitted",
      paymentStatus: kind === "transcript" ? "Pending" : "Not applicable",
      verificationNumber: "",
      details: details
    };
    const requests = getAcademicRequests();
    requests.unshift(request);
    if (!saveAcademicRequests(requests)) {
      showToast("Could not save the application. Please try again.", "error");
      return false;
    }

    appendAuditLog("Submitted " + (kind === "transcript" ? "transcript" : "result correction") +
      " application " + request.reference + " for " + user.indexNumber);
    showToast("Application submitted. Reference: " + request.reference, "success");
    return true;
  }

  function requestActionButton(label, request, action, container) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-secondary record-detail-button";
    button.textContent = label;
    button.addEventListener("click", function () {
      updateAcademicRequest(request.reference, action);
    });
    container.appendChild(button);
  }

  function gradeActionButton(label, submission, action, container) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-secondary record-detail-button";
    button.textContent = label;
    button.addEventListener("click", function () {
      updateGradeSubmission(submission.reference, action);
    });
    container.appendChild(button);
  }

  function renderAcademicRequests() {
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser || !canViewAcademicRequests(currentUser)) return;
    const isRegistry = canManageAcademicRequests(currentUser);
    const isFinance = canManageTranscriptPayments(currentUser) &&
      !canManageAcademicRequests(currentUser);
    const requests = getAcademicRequests().filter(function (request) {
      if (isRegistry) return true;
      if (isFinance) return request.kind === "transcript";
      return request.studentIndex === currentUser.indexNumber;
    });
    const tbody = $("academic-requests-body");
    tbody.textContent = "";
    $("requests-heading").textContent = isRegistry
      ? "Registry Application Queue"
      : (isFinance ? "Transcript Payment Verification" : "Transcript Applications");
    $("requests-description").textContent = isRegistry
      ? "Review transcript requests and result correction applications."
      : (isFinance
        ? "Verify transcript payments recorded outside this demonstration."
        : "Track transcript requests and result correction applications.");

    requests.forEach(function (request) {
      const row = document.createElement("tr");
      const label = request.kind === "transcript"
        ? (request.details.type === "physical" ? "Official physical transcript" : "Official digital transcript")
        : "Result correction: " + request.details.course + " (" + request.details.term + ")";
      const details = request.kind === "correction"
        ? request.details.reason
        : (request.details.type === "physical" ? request.details.address : "Digital delivery");
      const visibleDetails = isFinance ? label : details;
      [
        request.reference,
        request.studentName + " (" + request.studentIndex + ")",
        label,
        new Date(request.submittedAt).toLocaleDateString(),
        request.status,
        request.paymentStatus || "Not recorded",
        visibleDetails || "-",
        request.verificationNumber || "-"
      ].forEach(function (value) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      });

      const actions = document.createElement("td");
      if (isRegistry) {
        if (request.status === "Submitted") {
          if (request.kind === "transcript" &&
              request.paymentStatus !== "Verified" &&
              canManageTranscriptPayments(currentUser)) {
            requestActionButton("Verify external payment", request, "verify-payment", actions);
          } else if (request.kind !== "transcript" || request.paymentStatus === "Verified") {
            requestActionButton("Begin review", request, "review", actions);
          } else {
            const waiting = document.createElement("span");
            waiting.className = "hint";
            waiting.textContent = "Awaiting payment verification";
            actions.appendChild(waiting);
          }
        } else if (request.status === "Under review" && request.kind === "transcript") {
          if (request.paymentStatus === "Verified") {
            requestActionButton("Approve", request, "approve", actions);
          }
          requestActionButton("Reject", request, "reject", actions);
        } else if (request.status === "Under review") {
          requestActionButton("Resolve", request, "resolve", actions);
          requestActionButton("Reject", request, "reject", actions);
        } else if (request.status === "Approved") {
          requestActionButton(
            request.details.type === "physical" ? "Mark dispatched" : "Issue digital transcript",
            request,
            request.details.type === "physical" ? "dispatch" : "issue",
            actions
          );
        }
      } else if (isFinance && request.kind === "transcript" &&
                 request.status === "Submitted" &&
                 request.paymentStatus !== "Verified") {
        requestActionButton("Verify external payment", request, "verify-payment", actions);
      } else if (request.kind === "transcript" &&
                 request.details.type === "digital" &&
                 request.status === "Issued") {
        requestActionButton("Download official copy", request, "download", actions);
      } else if (request.status === "Submitted" || request.status === "Under review") {
        const waiting = document.createElement("span");
        waiting.className = "hint";
        waiting.textContent = "Awaiting review";
        actions.appendChild(waiting);
      }
      row.appendChild(actions);
      tbody.appendChild(row);
    });
    $("requests-empty").hidden = requests.length !== 0;
  }

  function updateAcademicRequest(reference, action) {
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser) {
      showToast("Sign in to continue.", "error");
      return;
    }
    const requests = getAcademicRequests();
    const request = requests.find(function (item) { return item.reference === reference; });
    if (!request) {
      showToast("Application not found. Refresh and try again.", "error");
      return;
    }

    if (action === "verify-payment") {
      if (!canManageTranscriptPayments(currentUser) ||
          request.kind !== "transcript" ||
          request.status !== "Submitted" ||
          request.paymentStatus === "Verified") {
        showToast("Payment cannot be verified in the current application state.", "error");
        return;
      }
      request.paymentStatus = "Verified";
      request.paymentVerifiedBy = currentUser.name;
      request.paymentVerifiedAt = new Date().toISOString();
      if (!saveAcademicRequests(requests)) {
        showToast("Could not save payment verification. Please try again.", "error");
        return;
      }
      appendAuditLog("Verified transcript payment for application " + request.reference +
        " by " + currentUser.name);
      showToast("External payment marked as verified.", "success");
      renderAcademicRequests();
      return;
    }

    if (action === "download") {
      const owner = request.studentIndex === currentUser.indexNumber &&
        ["student", "alumni"].includes(normalizedRole(currentUser));
      if (!owner || request.status !== "Issued" || request.details.type !== "digital") {
        showToast("This official transcript is not available for download.", "error");
        return;
      }
      downloadOfficialTranscript(request);
      return;
    }

    if (!canManageAcademicRequests(currentUser)) {
      showToast("Only authorized Registry staff can update applications.", "error");
      return;
    }

    if (action === "review" && request.status === "Submitted") {
      request.status = "Under review";
    } else if (action === "approve" &&
               request.kind === "transcript" &&
               request.status === "Under review" &&
               request.paymentStatus === "Verified") {
      request.status = "Approved";
    } else if (action === "resolve" && request.kind === "correction" && request.status === "Under review") {
      request.status = "Resolved";
    } else if (action === "reject" && ["Submitted", "Under review"].includes(request.status)) {
      request.status = "Rejected";
    } else if (["issue", "dispatch"].includes(action) &&
               request.kind === "transcript" &&
               request.status === "Approved" &&
               ((action === "issue" && request.details.type === "digital") ||
                (action === "dispatch" && request.details.type === "physical"))) {
      request.status = action === "issue" ? "Issued" : "Dispatched";
      request.verificationNumber = makeReference("HTU-VER");
      request.issuedAt = new Date().toISOString();
      request.issuedBy = currentUser.name;
    } else {
      showToast("That application action is not available in its current state.", "error");
      return;
    }

    if (!saveAcademicRequests(requests)) {
      showToast("Could not update the application. Please try again.", "error");
      return;
    }
    appendAuditLog("Updated application " + request.reference + " to " + request.status +
      " by " + currentUser.name);
    showToast("Application updated: " + request.status + ".", "success");
    renderAcademicRequests();
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
      }[character];
    });
  }

  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function downloadCsv(filename, heading, headers, rows) {
    const escapeCell = function (value) {
      return '"' + String(value == null ? "" : value).replace(/"/g, '""') + '"';
    };
    const lines = [[heading], headers].concat(rows).map(function (row) {
      return row.map(escapeCell).join(",");
    });
    downloadTextFile(filename, "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8");
  }

  function downloadStudentTranscript() {
    const user = HTUAuth.getCurrentUser();
    if (!user || !activeStudentCourses.length) {
      showToast("No academic results are available to download.", "error");
      return;
    }
    downloadCsv(
      user.indexNumber + "-student-transcript.csv",
      "HTU STUDENT COPY - UNOFFICIAL",
      ["Student", "Index Number", "Programme", "Semester", "Course Code", "Course", "Credits", "Grade", "Grade Point"],
      activeStudentCourses.map(function (course) {
        return [
          user.name,
          user.indexNumber,
          user.programme || "-",
          course.term,
          course.code,
          course.title,
          course.credits,
          course.grade,
          course.gradePoint.toFixed(1)
        ];
      })
    );
    showToast("Unofficial student transcript downloaded.", "success");
  }

  function downloadRegistrationRecord() {
    const user = HTUAuth.getCurrentUser();
    const courses = getCurrentSemesterCourses();
    if (!user || !courses.length) {
      showToast("No current semester registration records are available.", "error");
      return;
    }
    downloadCsv(
      user.indexNumber + "-registration-record.csv",
      "HTU CURRENT SEMESTER REGISTRATION RECORD - STUDENT COPY",
      ["Student", "Index Number", "Programme", "Level", "Semester", "Course Code", "Course", "Credits"],
      courses.map(function (course) {
        return [
          user.name,
          user.indexNumber,
          user.programme || "-",
          "Level " + course.level,
          course.term,
          course.code,
          course.title,
          course.credits
        ];
      })
    );
    showToast("Registration record downloaded.", "success");
  }

  function downloadOfficialTranscript(request) {
    const student = DEMO_STUDENTS.find(function (item) {
      return item.indexNumber === request.studentIndex;
    });
    const user = HTUStorage.findUserByIndex(request.studentIndex);
    if (!student || !user || request.status !== "Issued" || !request.verificationNumber) {
      showToast("Official transcript is not available for this application.", "error");
      return;
    }
    const courses = getStudentCoursework(student);
    const rows = courses.map(function (course) {
      return "<tr><td>" + escapeHtml(course.term) + "</td><td>" +
        escapeHtml(course.code) + "</td><td>" + escapeHtml(course.title) +
        "</td><td>" + course.credits + "</td><td>" + escapeHtml(course.grade) +
        "</td><td>" + course.gradePoint.toFixed(1) + "</td></tr>";
    }).join("");
    const semesterGpa = calculateGpa(getStudentCoursework(student).filter(function (course) {
      return course.level === student.level && course.semester === 2;
    }));
    const html = "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\">" +
      "<title>Official Transcript - " + escapeHtml(user.name) + "</title>" +
      "<style>body{font:15px Arial,sans-serif;max-width:900px;margin:40px auto;color:#17212b}" +
      "header{border-bottom:3px solid #0b5c92;padding-bottom:16px}table{width:100%;border-collapse:collapse}" +
      "th,td{border:1px solid #d7e0e8;padding:8px;text-align:left}th{background:#eef3f7}" +
      ".notice{margin:24px 0;padding:14px;border:1px solid #0b5c92}.brand{display:inline-grid;" +
      "place-items:center;width:44px;height:44px;margin-right:10px;border-radius:50%;background:#0b5c92;" +
      "color:#fff;font-weight:bold}</style>" +
      "<header><span class=\"brand\">HTU</span><h1>Ho Technical University</h1><h2>Official Academic Transcript</h2></header>" +
      "<p><strong>Student:</strong> " + escapeHtml(user.name) + "</p>" +
      "<p><strong>Index number:</strong> " + escapeHtml(user.indexNumber) + "</p>" +
      "<p><strong>Programme:</strong> " + escapeHtml(user.programme || "-") + "</p>" +
      "<p><strong>Faculty / Department:</strong> " + escapeHtml(user.faculty || "-") + "</p>" +
      "<p><strong>Admission date:</strong> 1 September " + student.startYear + "</p>" +
      "<p><strong>Graduation date:</strong> " + (student.level === 400 ? "Not recorded" : "Not applicable") + "</p>" +
      "<p><strong>Semester GPA:</strong> " + semesterGpa + " &nbsp; <strong>CGPA:</strong> " +
      calculateGpa(courses) + "</p>" +
      "<p><strong>Total credits earned:</strong> " + courses.reduce(function (total, course) {
        return total + course.credits;
      }, 0) + "</p>" +
      "<p><strong>Degree classification:</strong> Not recorded in demonstration data</p>" +
      "<table><thead><tr><th>Semester</th><th>Code</th><th>Course</th><th>Credits</th><th>Grade</th><th>Grade Point</th></tr></thead>" +
      "<tbody>" + rows + "</tbody></table>" +
      "<section class=\"notice\"><strong>Registry authorization:</strong> Issued by " +
      escapeHtml(request.issuedBy || "HTU Registry") + "<br><strong>Verification number:</strong> " +
      escapeHtml(request.verificationNumber) + "<br>Verify this document using the HTU transcript verification service.</section>" +
      "<p><em>Demonstration document. Official signatures, QR verification and secure validation require university systems.</em></p>" +
      "</html>";
    downloadTextFile(
      user.indexNumber + "-official-transcript.html",
      html,
      "text/html;charset=utf-8"
    );
    showToast("Official transcript copy downloaded.", "success");
  }

  function verifyTranscript(event) {
    event.preventDefault();
    const code = $("verification-number").value.trim().toUpperCase();
    const request = getAcademicRequests().find(function (item) {
      return item.verificationNumber === code &&
        (item.status === "Issued" || item.status === "Dispatched");
    });
    $("verification-result").hidden = !request;
    $("verification-empty").hidden = !!request;
    if (!request) return;

    $("verification-student").textContent = request.studentName;
    $("verification-programme").textContent = request.programme;
    $("verification-reference").textContent = request.reference;
    $("verification-issued").textContent = request.issuedAt
      ? new Date(request.issuedAt).toLocaleDateString()
      : "-";
    $("verification-status").textContent = request.status;
  }

  function getAcademicResultSubmissions() {
    try {
      const saved = localStorage.getItem(ACADEMIC_RESULTS_KEY);
      const submissions = saved ? JSON.parse(saved) : [];
      return Array.isArray(submissions) ? submissions : [];
    } catch (error) {
      console.error("Could not read submitted academic results:", error);
      return [];
    }
  }

  function saveAcademicResultSubmissions(submissions) {
    try {
      localStorage.setItem(ACADEMIC_RESULTS_KEY, JSON.stringify(submissions));
      return true;
    } catch (error) {
      console.error("Could not save submitted academic results:", error);
      return false;
    }
  }

  function getGradeSubmissionStudent() {
    const index = $("grade-student").value;
    return DEMO_STUDENTS.find(function (student) {
      return student.indexNumber === index;
    }) || null;
  }

  function populateGradeSubmissionForm() {
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser || !canSubmitGrades(currentUser)) return;
    const visibleIndexes = getVisibleUsers(currentUser).filter(function (user) {
      return user.role === "student";
    }).map(function (user) {
      return user.indexNumber;
    });
    const select = $("grade-student");
    select.textContent = "";
    DEMO_STUDENTS.filter(function (student) {
      return visibleIndexes.indexOf(student.indexNumber) !== -1;
    }).forEach(function (student) {
      const option = document.createElement("option");
      option.value = student.indexNumber;
      option.textContent = student.name + " (" + student.indexNumber + ")";
      select.appendChild(option);
    });

    const student = getGradeSubmissionStudent();
    select.disabled = !student;
    $("grade-submission-form").querySelector('button[type="submit"]').disabled = !student;
    updateGradeLevelOptions();
  }

  function updateGradeLevelOptions() {
    const student = getGradeSubmissionStudent();
    const levelSelect = $("grade-level");
    levelSelect.textContent = "";
    if (student) {
      for (let level = 100; level <= student.level; level += 100) {
        const option = document.createElement("option");
        option.value = String(level);
        option.textContent = "Level " + level;
        levelSelect.appendChild(option);
      }
    }
    levelSelect.disabled = !student;
    $("grade-semester").disabled = !student;
  }

  function submitGrade(event) {
    event.preventDefault();
    const lecturer = HTUAuth.getCurrentUser();
    const student = getGradeSubmissionStudent();
    if (!lecturer || !canSubmitGrades(lecturer) || !student) {
      showToast("A lecturer account and an assigned student are required.", "error");
      return;
    }
    const assignedStudent = getVisibleUsers(lecturer).some(function (user) {
      return user.indexNumber === student.indexNumber && user.role === "student";
    });
    if (!assignedStudent) {
      showToast("You are not assigned to submit results for this student.", "error");
      return;
    }

    const level = Number($("grade-level").value);
    const semester = Number($("grade-semester").value);
    const course = {
      code: $("grade-course-code").value.trim().toUpperCase(),
      title: $("grade-course-title").value.trim(),
      credits: Number($("grade-course-credits").value)
    };
    const gradeParts = $("grade-value").value.split("|");
    if (!/^[A-Z0-9-]{2,12}$/.test(course.code) ||
        course.title.length < 3 ||
        !Number.isInteger(course.credits) ||
        course.credits < 1 ||
        course.credits > 10 ||
        !gradeParts[0] ||
        !gradeParts[1]) {
      showToast("Select a valid course and grade.", "error");
      return;
    }

    const academicYearStart = student.startYear + level / 100 - 1;
    const term = academicYearStart + "/" + (academicYearStart + 1) + " Semester " + semester;
    const submissions = getAcademicResultSubmissions();
    const duplicate = getStudentCoursework(student).concat(submissions).some(function (item) {
      return item.studentIndex === student.indexNumber &&
        item.term === term &&
        item.code === course.code &&
        item.status !== "Rejected";
    });
    if (duplicate) {
      showToast("A result for this course and semester already exists.", "error");
      populateGradeSubmissionForm();
      return;
    }

    submissions.unshift({
      reference: makeReference("GR"),
      studentIndex: student.indexNumber,
      studentName: student.name,
      level: level,
      semester: semester,
      term: term,
      code: course.code,
      title: course.title,
      credits: course.credits,
      grade: gradeParts[0],
      gradePoint: Number(gradeParts[1]),
      submittedBy: lecturer.name,
      submittedAt: new Date().toISOString(),
      status: "Submitted"
    });
    if (!saveAcademicResultSubmissions(submissions)) {
      showToast("Could not submit the result. Please try again.", "error");
      return;
    }

    appendAuditLog("Lecturer " + lecturer.name + " submitted " + course.code +
      " for " + student.indexNumber + " for approval");
    showToast("Result submitted for academic approval.", "success");
    $("grade-course-code").value = "";
    $("grade-course-title").value = "";
    $("grade-course-credits").value = "";
    populateGradeSubmissionForm();
  }

  function renderGradeApprovals() {
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser || !canApproveGrades(currentUser)) return;
    const submissions = getAcademicResultSubmissions().filter(function (submission) {
      return canReviewGradeSubmission(currentUser, submission);
    });
    const tbody = $("grade-approvals-body");
    tbody.textContent = "";
    submissions.forEach(function (submission) {
      const row = document.createElement("tr");
      [
        submission.studentName + " (" + submission.studentIndex + ")",
        submission.term,
        submission.code + " — " + submission.title,
        submission.grade,
        submission.submittedBy,
        submission.status
      ].forEach(function (value) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      });
      const actions = document.createElement("td");
      if (submission.status === "Submitted") {
        gradeActionButton("Approve", submission, "approve-grade", actions);
        gradeActionButton("Reject", submission, "reject-grade", actions);
      } else if (submission.status === "Approved") {
        gradeActionButton("Publish result", submission, "publish-grade", actions);
        gradeActionButton("Reject", submission, "reject-grade", actions);
      }
      row.appendChild(actions);
      tbody.appendChild(row);
    });
    $("grade-approvals-empty").hidden = submissions.some(function (item) {
      return item.status === "Submitted" || item.status === "Approved";
    });
  }

  function updateGradeSubmission(reference, action) {
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser || !canApproveGrades(currentUser)) {
      showToast("Only authorized academic officers can approve and publish results.", "error");
      return;
    }
    const submissions = getAcademicResultSubmissions();
    const submission = submissions.find(function (item) {
      return item.reference === reference;
    });
    if (!submission) {
      showToast("Result submission not found.", "error");
      return;
    }
    if (!canReviewGradeSubmission(currentUser, submission)) {
      showToast("You are not assigned to review results for this student.", "error");
      return;
    }
    if (action === "approve-grade" && submission.status === "Submitted") {
      submission.status = "Approved";
      submission.approvedBy = currentUser.name;
      submission.approvedAt = new Date().toISOString();
    } else if (action === "publish-grade" && submission.status === "Approved") {
      submission.status = "Published";
      submission.publishedBy = currentUser.name;
      submission.publishedAt = new Date().toISOString();
    } else if (action === "reject-grade" &&
               (submission.status === "Submitted" || submission.status === "Approved")) {
      submission.status = "Rejected";
      submission.rejectedBy = currentUser.name;
      submission.rejectedAt = new Date().toISOString();
    } else {
      showToast("That result action is not available in its current state.", "error");
      return;
    }
    if (!saveAcademicResultSubmissions(submissions)) {
      showToast("Could not update the result submission.", "error");
      return;
    }
    appendAuditLog(currentUser.name + " changed result " + submission.reference +
      " to " + submission.status);
    showToast("Result " + submission.status.toLowerCase() + ".", "success");
    renderGradeApprovals();
  }

  function showStudentDetails(user) {
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser) return;

    const lecturer = normalizedRole(currentUser) === "lecturer";
    const hasDetailedAccess = !lecturer || hasLecturerDetailAccess();
    const student = DEMO_STUDENTS.find(function (item) {
      return "demo_" + item.indexNumber === user.id;
    });
    const courses = student ? getStudentCoursework(student) : [];
    const currentSemesterCourses = student
      ? courses.filter(function (course) {
        return course.level === student.level && course.semester === 2;
      })
      : [];
    const payments = student ? student.payments : [];

    $("student-detail-name").textContent = user.name || "Student details";
    $("student-detail-index").textContent = user.indexNumber || "-";
    $("student-detail-programme").textContent = user.programme || "-";
    $("student-detail-level").textContent = user.level ? "Level " + user.level : "-";
    $("student-detail-status").textContent = user.studentStatus || "-";
    $("student-detail-email-label").hidden = lecturer && !hasDetailedAccess;
    $("student-detail-email").hidden = lecturer && !hasDetailedAccess;
    $("student-detail-email").textContent = hasDetailedAccess ? (user.email || "-") : "-";
    $("student-detail-restricted").hidden = !lecturer || hasDetailedAccess;
    $("student-detail-extended").hidden = lecturer && !hasDetailedAccess;

    const visibleCourses = hasDetailedAccess ? courses : [];
    const visiblePayments = hasDetailedAccess ? payments : [];
    $("student-detail-gpa").textContent = calculateGpa(
      hasDetailedAccess ? currentSemesterCourses : []
    );
    $("student-detail-cgpa").textContent = calculateGpa(visibleCourses);
    replaceTableRows($("student-detail-transcript"), visibleCourses.map(function (course) {
      return [
        course.term,
        course.code,
        course.title,
        course.credits,
        course.grade,
        course.gradePoint.toFixed(1)
      ];
    }));
    replaceTableRows($("student-detail-payments"), visiblePayments.map(function (payment) {
      return [
        payment.date,
        payment.reference,
        payment.description,
        payment.amount.toFixed(2),
        payment.status
      ];
    }));
    $("student-detail-transcript-empty").hidden = visibleCourses.length !== 0;
    $("student-detail-payments-empty").hidden = visiblePayments.length !== 0;
    $("student-detail-panel").hidden = false;
    $("student-detail-panel").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  $("student-detail-close").addEventListener("click", function () {
    clearStudentDetails();
  });

  window.addEventListener("storage", function (event) {
    if (event.key !== LECTURER_DETAIL_ACCESS_KEY) return;
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser || normalizedRole(currentUser) !== "lecturer") return;
    if (event.newValue !== "true") {
      $("student-detail-panel").hidden = true;
    }
    renderStudentRecords();
  });

  $("mark-all-read").addEventListener("click", function () {
    $("notif-badge").hidden = true;
    $("notification-empty").hidden = false;
    $("notification-list").innerHTML = "";
  });

  /* ---------- Toast helper ---------- */
  function showToast(message, type) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    if (type === "success") toast.style.borderColor = "var(--color-success)";
    if (type === "error") toast.style.borderColor = "var(--color-danger)";
    $("toast-container").appendChild(toast);
    window.setTimeout(function () { toast.remove(); }, 4000);
  }

  /* ---------- Admin Console & Audit Log ---------- */
  function getAuditLogs() {
    try {
      const raw = localStorage.getItem(AUDIT_LOG_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function appendAuditLog(entryText) {
    const logs = getAuditLogs();
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    logs.unshift({ time: time, text: entryText });
    localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(logs.slice(0, 100)));
    renderAuditLog();
  }

  function renderAuditLog() {
    const list = $("auditLogList");
    if (!list) return;
    const logs = getAuditLogs();
    list.innerHTML = "";
    if (!logs.length) {
      const li = document.createElement("li");
      li.textContent = "No audit activity recorded yet.";
      list.appendChild(li);
      return;
    }
    logs.forEach(function (item) {
      const li = document.createElement("li");
      const spanText = document.createElement("span");
      spanText.textContent = item.text;
      const spanTime = document.createElement("span");
      spanTime.className = "log-time";
      spanTime.textContent = item.time;
      li.appendChild(spanText);
      li.appendChild(spanTime);
      list.appendChild(li);
    });
  }

  function renderAdminUsers() {
    const currentUser = HTUAuth.getCurrentUser();
    if (!currentUser) return;

    const lecturerAccessPanel = $("lecturer-access-panel");
    const lecturerDetailAccess = $("lecturer-detail-access");
    if (lecturerAccessPanel && lecturerDetailAccess) {
      lecturerAccessPanel.hidden = !isSuperadmin(currentUser);
      lecturerDetailAccess.checked = hasLecturerDetailAccess();
    }

    const loggedInEl = $("acLoggedInUser");
    if (loggedInEl) {
      loggedInEl.textContent = currentUser.name + " (" + (ROLE_LABELS[normalizedRole(currentUser)] || "User") + ")";
    }

    const allUsers = getVisibleUsers(currentUser);
    const query = ($("searchInput") ? $("searchInput").value : "").trim().toLowerCase();
    const filtered = allUsers.filter(function (u) {
      return [u.name, u.email, u.indexNumber].join(" ").toLowerCase().includes(query);
    });

    const activeCount = allUsers.filter(function (u) { return u.status !== "suspended"; }).length;
    const suspendedCount = allUsers.filter(function (u) { return u.status === "suspended"; }).length;
    const adminCount = allUsers.filter(function (u) { return isAuthority(u); }).length;

    if ($("totalUsers")) $("totalUsers").textContent = String(allUsers.length);
    if ($("activeUsers")) $("activeUsers").textContent = String(activeCount);
    if ($("suspendedUsers")) $("suspendedUsers").textContent = String(suspendedCount);
    if ($("adminUsers")) $("adminUsers").textContent = String(adminCount);

    const tbody = $("userTableBody");
    if (!tbody) return;
    tbody.innerHTML = "";

    filtered.forEach(function (user) {
      const isCurrent = user.indexNumber === currentUser.indexNumber;
      const fullRecord = HTUStorage.findUserByIndex(user.indexNumber);
      const isSuspended = fullRecord && fullRecord.status === "suspended";

      const tr = document.createElement("tr");
      if (isCurrent) tr.className = "current-admin-row";

      const userTd = document.createElement("td");
      const nameStrong = document.createElement("strong");
      nameStrong.textContent = user.name || "-";
      userTd.appendChild(nameStrong);
      if (isCurrent) {
        const youSpan = document.createElement("span");
        youSpan.className = "you-tag";
        youSpan.textContent = "YOU";
        userTd.appendChild(youSpan);
      }
      const emailSmall = document.createElement("span");
      emailSmall.className = "user-email";
      emailSmall.textContent = user.email || "-";
      userTd.appendChild(emailSmall);
      tr.appendChild(userTd);

      const roleTd = document.createElement("td");
      const roleSelect = document.createElement("select");
      roleSelect.className = "admin-role-select";
      roleSelect.setAttribute("aria-label", "Role for " + user.name);

      const availableRoles = isSuperadmin(currentUser)
        ? [
          "student",
          "alumni",
          "records_officer",
          "lecturer",
          "hod",
          "dean",
          "academic_affairs_officer",
          "registrar",
          "vice_chancellor",
          "finance_officer",
          "external_verifier",
          "superadmin"
        ]
        : [normalizedRole(user)];

      availableRoles.forEach(function (role) {
        const option = document.createElement("option");
        option.value = role;
        option.textContent = ROLE_LABELS[role] || role;
        option.selected = normalizedRole(user) === role;
        roleSelect.appendChild(option);
      });

      roleSelect.disabled = !isSuperadmin(currentUser) || user.indexNumber === "admin" || isCurrent;
      roleSelect.addEventListener("change", function () {
        const nextRole = roleSelect.value;
        if (HTUStorage.updateUser(user.indexNumber, { role: nextRole })) {
          appendAuditLog("Changed role of " + user.name + " to " + (ROLE_LABELS[nextRole] || nextRole));
          showToast("Updated role for " + user.name + " to " + (ROLE_LABELS[nextRole] || nextRole) + ".", "success");
          renderAdminUsers();
        }
      });

      roleTd.appendChild(roleSelect);
      tr.appendChild(roleTd);

      const statusTd = document.createElement("td");
      const statusBadge = document.createElement("span");
      statusBadge.className = "ac-badge " + (isSuspended ? "badge-suspended" : "badge-active");
      statusBadge.textContent = isSuspended ? "Suspended" : "Active";
      statusTd.appendChild(statusBadge);
      tr.appendChild(statusTd);

      const actionsTd = document.createElement("td");
      actionsTd.className = "actions-cell";

      const suspendBtn = document.createElement("button");
      suspendBtn.type = "button";
      suspendBtn.className = "btn btn-warning";
      suspendBtn.textContent = isSuspended ? "Activate" : "Suspend";
      suspendBtn.disabled = !isSuperadmin(currentUser) || user.indexNumber === "admin" || isCurrent;
      suspendBtn.addEventListener("click", function () {
        const nextStatus = isSuspended ? "active" : "suspended";
        if (HTUStorage.updateUser(user.indexNumber, { status: nextStatus })) {
          appendAuditLog((isSuspended ? "Activated" : "Suspended") + " account: " + user.name);
          showToast("Account " + (isSuspended ? "activated" : "suspended") + ".", "success");
          renderAdminUsers();
        }
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger";
      delBtn.textContent = "Delete";
      delBtn.disabled = !isSuperadmin(currentUser) || user.indexNumber === "admin" || isCurrent;
      delBtn.addEventListener("click", function () {
        if (!window.confirm("Delete " + user.name + "? This cannot be undone.")) return;
        if (HTUStorage.deleteUser(user.indexNumber)) {
          appendAuditLog("Deleted account: " + user.name + " (" + user.email + ")");
          showToast("Deleted " + user.name + ".", "success");
          renderAdminUsers();
        }
      });

      actionsTd.appendChild(suspendBtn);
      actionsTd.appendChild(delBtn);
      tr.appendChild(actionsTd);
      tbody.appendChild(tr);
    });

    renderAuditLog();
  }

  function updateAdminEmailField() {
    const emailInput = $("newUserEmail");
    const hint = $("newUserEmailHint");
    const isStudent = $("newUserRole").value === "student";

    emailInput.readOnly = isStudent;
    emailInput.required = !isStudent;
    if (isStudent) {
      const nextIndex = getNextStudentIndex();
      emailInput.value = nextIndex ? nextIndex + EMAIL_DOMAIN : "";
      hint.textContent = nextIndex
        ? "Generated from the next available student index."
        : "No student index numbers remain in the allowed range.";
    } else {
      emailInput.value = "";
      hint.textContent = "Enter the staff member's HTU email address.";
    }
  }

  $("newUserRole").addEventListener("change", updateAdminEmailField);

  if ($("addUserForm")) {
    $("addUserForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      const fullName = $("newUserName").value.trim();
      const roleVal = $("newUserRole").value;
      const password = $("newUserPassword").value;
      if (!fullName) return;
      if (!isValidPassword(password)) {
        showToast("Password must be at least 8 characters with a letter and a number.", "error");
        return;
      }
      const generatedIndex = roleVal === "student"
        ? getNextStudentIndex()
        : String(Math.floor(1000000000 + Math.random() * 9000000000));
      if (!generatedIndex) {
        showToast("No student index numbers remain in the 0325080000-0325080100 range.", "error");
        return;
      }
      const email = roleVal === "student"
        ? getStudentEmail(generatedIndex)
        : $("newUserEmail").value.trim().toLowerCase();
      if (!email) return;
      if (HTUStorage.findUserByEmail(email)) {
        showToast("An account with that email already exists.", "error");
        return;
      }
      $("newUserEmail").value = email;
      let salt;
      let passwordHash;
      try {
        salt = HTUStorage.generateSalt();
        passwordHash = await HTUStorage.hashPassword(password, salt);
      } catch (err) {
        showToast(err.message, "error");
        return;
      }
      const saved = HTUStorage.addUser({
        id: "u_" + Date.now(),
        name: fullName,
        indexNumber: generatedIndex,
        email: email,
        faculty: "Applied Sciences",
        programme: "BSc Computer Science",
        role: roleVal,
        status: "active",
        studentStatus: roleVal === "student" ? "Enrolled" : "",
        level: roleVal === "student" ? 100 : null,
        salt: salt,
        passwordHash: passwordHash,
        createdAt: new Date().toISOString()
      });
      if (saved) {
        appendAuditLog("Added user " + fullName + " (" + email + ") as " + (ROLE_LABELS[roleVal] || roleVal));
        showToast("Added " + fullName + " with a unique account password.", "success");
        $("addUserForm").reset();
        updateAdminEmailField();
        renderAdminUsers();
      } else {
        showToast("Could not save this account. Please try again.", "error");
      }
    });
  }

  if ($("searchInput")) {
    $("searchInput").addEventListener("input", renderAdminUsers);
  }

  if ($("clearLogBtn")) {
    $("clearLogBtn").addEventListener("click", function () {
      localStorage.removeItem(AUDIT_LOG_KEY);
      renderAuditLog();
      showToast("Audit log cleared.", "success");
    });
  }

  if ($("lecturer-detail-access")) {
    $("lecturer-detail-access").addEventListener("change", function () {
      const currentUser = HTUAuth.getCurrentUser();
      if (!currentUser || !isSuperadmin(currentUser)) {
        $("lecturer-detail-access").checked = hasLecturerDetailAccess();
        showToast("Only a superadmin can change lecturer access.", "error");
        return;
      }

      const enabled = $("lecturer-detail-access").checked;
      localStorage.setItem(LECTURER_DETAIL_ACCESS_KEY, String(enabled));
      appendAuditLog((enabled ? "Granted" : "Revoked") +
        " extended student-record access for all lecturers");
      showToast(enabled
        ? "Extended student-record access enabled for all lecturers."
        : "Extended student-record access revoked for all lecturers.", "success");
    });
  }

  if ($("records-search")) {
    $("records-search").addEventListener("input", renderStudentRecords);
  }

  /* ---------- Default admin account ----------
     Username: admin     Password: Admin123   */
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
      status: "active",
      salt: salt,
      passwordHash: await HTUStorage.hashPassword("Admin123", salt),
      createdAt: new Date().toISOString()
    });
  }

  async function seedDemoStudents() {
    const seedKey = "htu_student_portal_demo_students_seeded_v5";
    if (localStorage.getItem(seedKey) === "true") return;

    for (const student of DEMO_STUDENTS) {
      const email = getStudentEmail(student.indexNumber);
      const currentAccount = HTUStorage.findUserByIndex(student.indexNumber);
      if (currentAccount) {
        if (currentAccount.id === "demo_" + student.indexNumber &&
            currentAccount.name === student.name) {
          const salt = HTUStorage.generateSalt();
          const passwordHash = await HTUStorage.hashPassword(student.demoPassword, salt);
          const updated = HTUStorage.updateUser(student.indexNumber, {
            email: email,
            salt: salt,
            passwordHash: passwordHash
          });
          if (!updated) {
            throw new Error("Could not update sample student account " + student.indexNumber + ".");
          }
        }
        continue;
      }

      const legacyAccount = HTUStorage.findUserByIndex(student.previousIndexNumber);
      if (legacyAccount &&
          legacyAccount.id === "demo_" + student.previousIndexNumber &&
          legacyAccount.name === student.name) {
        const salt = HTUStorage.generateSalt();
        const passwordHash = await HTUStorage.hashPassword(student.demoPassword, salt);
        const migrated = HTUStorage.updateUser(student.previousIndexNumber, {
          id: "demo_" + student.indexNumber,
          indexNumber: student.indexNumber,
          email: email,
          salt: salt,
          passwordHash: passwordHash
        });
        if (!migrated) {
          throw new Error("Could not update sample student index " + student.previousIndexNumber + ".");
        }
        continue;
      }

      const salt = HTUStorage.generateSalt();
      const passwordHash = await HTUStorage.hashPassword(student.demoPassword, salt);
      const saved = HTUStorage.addUser({
        id: "demo_" + student.indexNumber,
        name: student.name,
        indexNumber: student.indexNumber,
        email: email,
        faculty: "Applied Sciences",
        programme: "BSc Computer Science",
        role: "student",
        status: "active",
        studentStatus: "Enrolled",
        level: student.level,
        salt: salt,
        passwordHash: passwordHash,
        createdAt: new Date(student.startYear + "-09-01").toISOString()
      });

      if (!saved) {
        throw new Error("Could not save sample student " + student.indexNumber + ".");
      }
    }

    for (const user of HTUStorage.getUsers()) {
      if (user.role !== "student" || !user.indexNumber) continue;

      const email = getStudentEmail(user.indexNumber);
      if (user.email === email) continue;

      const existingEmail = HTUStorage.findUserByEmail(email);
      if (existingEmail && existingEmail.indexNumber !== user.indexNumber) {
        throw new Error("Cannot assign " + email + "; it is already used by another account.");
      }

      const updated = HTUStorage.updateUser(user.indexNumber, { email: email });
      if (!updated) {
        throw new Error("Could not update student email for " + user.indexNumber + ".");
      }
    }

    localStorage.setItem(seedKey, "true");
  }

  /* ---------- REGISTRATION ---------- */
  async function handleRegister(event) {
    event.preventDefault();
    clearRegisterErrors();

    const name         = $("reg-name").value.trim();
    const index        = $("reg-index").value.trim();
    const email        = getStudentEmail(index);
    const facultySel   = $("reg-faculty");
    const programmeSel = $("reg-programme");
    const password     = $("reg-password").value;
    const confirm      = $("reg-confirm").value;

    let valid = true;

    if (!name || !facultySel.value || !programmeSel.value) {
      showMsg(registerMsg, "Please fill in every field.", "error");
      valid = false;
    }

    if (!isValidStudentIndex(index)) {
      setFieldError("reg-index-error",
        "Use 0325080 followed by a number from 000 to 100 (for example, 0325080007).");
      valid = false;
    } else if (HTUStorage.findUserByIndex(index)) {
      setFieldError("reg-index-error", "This index number is already registered.");
      valid = false;
    }

    if (email && HTUStorage.findUserByEmail(email)) {
      setFieldError("reg-email-error", "This email is already registered.");
      valid = false;
    }

    if (!isValidPassword(password)) {
      showMsg(registerMsg,
        "Password must be at least 8 characters with a letter and a number.", "error");
      valid = false;
    }

    if (password !== confirm) {
      setFieldError("reg-confirm-error", "Passwords do not match.");
      valid = false;
    }

    if (!valid) return;

    let salt, passwordHash;
    try {
      salt = HTUStorage.generateSalt();
      passwordHash = await HTUStorage.hashPassword(password, salt);
    } catch (err) {
      showMsg(registerMsg, err.message, "error");
      return;
    }

    const saved = HTUStorage.addUser({
      id: "u_" + Date.now(),
      name: name,
      indexNumber: index,
      email: email,
      faculty: facultySel.options[facultySel.selectedIndex].text,
      programme: programmeSel.options[programmeSel.selectedIndex].text,
      role: "student",
      status: "active",
      studentStatus: "Enrolled",
      level: 100,
      salt: salt,
      passwordHash: passwordHash,
      createdAt: new Date().toISOString()
    });

    if (!saved) {
      showMsg(registerMsg, "Could not save your account. Please try again.", "error");
      return;
    }

    registerForm.reset();
    $("reg-email").value = "";
    showForm("login");
    $("login-id").value = index;
    showMsg(loginMsg, "Account created. Please sign in.", "success");
    $("login-password").focus();
  }

  /* ---------- LOGIN ---------- */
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

    const failMessage = "Incorrect index number/username or password.";
    const user = HTUStorage.findUserByIndex(id);
    if (!user) {
      showMsg(loginMsg, failMessage, "error");
      return;
    }

    try {
      const attempt = await HTUStorage.hashPassword(password, user.salt);
      if (attempt !== user.passwordHash) {
        showMsg(loginMsg, failMessage, "error");
        return;
      }
    } catch (err) {
      showMsg(loginMsg, err.message, "error");
      return;
    }

    if (user.status === "suspended") {
      showMsg(loginMsg, "This account has been suspended. Contact an administrator.", "error");
      return;
    }

    HTUStorage.saveSession(user.indexNumber, remember);
    loginForm.reset();
    openApp(user);
  }

  /* ---------- SHOWING THE APP / LOGGING OUT ---------- */
  function openApp(user) {
    authSection.hidden = true;
    appSection.hidden = false;
    clearStudentDetails();

    const firstName = user.name.split(" ")[0];
    const initials = user.name.split(" ")
      .filter(Boolean).slice(0, 2)
      .map(function (w) { return w[0].toUpperCase(); }).join("");

    $("user-avatar").textContent = initials || "?";
    $("user-name").textContent = user.name;
    $("user-index").textContent = user.indexNumber;
    $("user-role").textContent = ROLE_LABELS[normalizedRole(user)] || "Student";

    document.querySelectorAll(".js-first-name").forEach(function (el) {
      el.textContent = firstName;
    });

    $("pd-name").textContent      = user.name;
    $("pd-index").textContent     = user.indexNumber;
    $("pd-email").textContent     = user.email;
    $("pd-faculty").textContent   = user.faculty;
    $("pd-programme").textContent = user.programme;
    $("pd-level").textContent     = user.level ? "Level " + user.level : "-";
    $("pd-status").textContent    = user.studentStatus || (user.role === "student" ? "Enrolled" : "-");
    $("pd-role").textContent      = ROLE_LABELS[normalizedRole(user)] || "Student";

    const role = normalizedRole(user);
    $("nav-student-records").hidden = !canViewStudentRecords(user);
    $("nav-academic-summary").hidden = !canViewAcademicSummary(user);
    $("nav-grade-entry").hidden = !canSubmitGrades(user);
    $("nav-results-approval").hidden = !canApproveGrades(user);
    $("nav-admin").hidden = !isSuperadmin(user);
    $("nav-requests").hidden = !canViewAcademicRequests(user);
    $("requests-nav-label").textContent = canManageAcademicRequests(user)
      ? "Registry Queue"
      : (canManageTranscriptPayments(user) ? "Payment Review" : "Applications");
    $("nav-verification").hidden = role !== "external_verifier" && role !== "superadmin";
    populateDemoData(user);
    showView(role === "external_verifier" ? "verification" : "dashboard");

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

  /* ---------- START-UP ---------- */
  async function init() {
    loginForm.addEventListener("submit", handleLogin);
    registerForm.addEventListener("submit", handleRegister);
    $("logout-btn").addEventListener("click", handleLogout);
    document.querySelectorAll("[data-service-view]").forEach(function (button) {
      button.addEventListener("click", function () {
        showView(button.dataset.serviceView);
      });
    });
    $("view-current-semester-results").addEventListener("click", function () {
      const currentCourses = getCurrentSemesterCourses();
      $("semester-filter").value = currentCourses.length ? currentCourses[0].term : "all";
      renderTranscriptCourses();
      showView("transcript");
    });
    $("view-complete-history").addEventListener("click", function () {
      $("semester-filter").value = "all";
      renderTranscriptCourses();
      showView("transcript");
    });
    $("semester-filter").addEventListener("change", renderTranscriptCourses);
    $("correction-semester").addEventListener("change", updateCorrectionCourseOptions);
    $("download-student-transcript").addEventListener("click", downloadStudentTranscript);
    $("transcript-download").addEventListener("click", downloadStudentTranscript);
    $("download-registration-record").addEventListener("click", downloadRegistrationRecord);
    $("transcript-delivery-type").addEventListener("change", function () {
      const physical = this.value === "physical";
      $("physical-address-group").hidden = !physical;
      $("transcript-delivery-address").required = physical;
    });
    $("transcript-request-form").addEventListener("submit", function (event) {
      event.preventDefault();
      const type = $("transcript-delivery-type").value;
      const submitted = submitAcademicRequest("transcript", {
        type: type,
        address: type === "physical" ? $("transcript-delivery-address").value.trim() : ""
      });
      if (submitted) {
        this.reset();
        $("physical-address-group").hidden = true;
        $("transcript-delivery-address").required = false;
        showView("requests");
      }
    });
    $("correction-request-form").addEventListener("submit", function (event) {
      event.preventDefault();
      const selection = $("correction-course").value.split("|");
      const submitted = submitAcademicRequest("correction", {
        term: $("correction-semester").value,
        course: selection.slice(1).join("|"),
        reason: $("correction-reason").value.trim()
      });
      if (submitted) {
        this.reset();
        updateCorrectionCourseOptions();
        showView("requests");
      }
    });
    $("transcript-verification-form").addEventListener("submit", verifyTranscript);
    $("grade-student").addEventListener("change", updateGradeLevelOptions);
    $("grade-submission-form").addEventListener("submit", submitGrade);
    populateFaculties();

    const savedTheme = localStorage.getItem("htu_student_portal_theme");
    applyTheme(savedTheme === "dark" ? "dark" : "light");

    try {
      await seedAdmin();
    } catch (err) {
      console.error("Could not create the default admin:", err);
    }

    try {
      await seedDemoStudents();
    } catch (err) {
      console.error("Could not create sample student accounts:", err);
    }
    updateAdminEmailField();

    const user = HTUStorage.getCurrentUser();
    if (user) {
      openApp(user);
    } else {
      HTUStorage.clearSession();
    }
  }

  window.HTUAuth = { getCurrentUser: HTUStorage.getCurrentUser };

  document.addEventListener("DOMContentLoaded", init);
})();