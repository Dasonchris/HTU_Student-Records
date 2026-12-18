(function () {
  "use strict";

  const USERS_KEY = "htu_student_portal_users";
  const SESSION_KEY = "htu_student_portal_session";

  function readJson(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      console.error("Could not read storage:", error);
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("Could not write storage:", error);
      return false;
    }
  }

  function getUsers() {
    const users = readJson(USERS_KEY, []);
    return Array.isArray(users) ? users : [];
  }

  function findUserByIndex(indexNumber) {
    const normalized = String(indexNumber || "").trim();
    return getUsers().find(function (user) {
      return String(user.indexNumber).toLowerCase() === normalized.toLowerCase();
    }) || null;
  }

  function findUserByEmail(email) {
    const normalized = String(email || "").trim().toLowerCase();
    return getUsers().find(function (user) {
      return String(user.email).toLowerCase() === normalized;
    }) || null;
  }

  function addUser(user) {
    const users = getUsers();
    users.push(user);
    return writeJson(USERS_KEY, users);
  }

  function updateUser(indexNumber, updates) {
    const users = getUsers();
    const index = users.findIndex(function (user) {
      return String(user.indexNumber).toLowerCase() === String(indexNumber).toLowerCase();
    });
    if (index === -1) return false;
    const previousIndexNumber = String(users[index].indexNumber);
    const nextIndexNumber = String(updates.indexNumber || previousIndexNumber);
    const duplicate = users.some(function (user, userIndex) {
      return userIndex !== index &&
        String(user.indexNumber).toLowerCase() === nextIndexNumber.toLowerCase();
    });
    if (duplicate) return false;

    users[index] = Object.assign({}, users[index], updates);
    if (!writeJson(USERS_KEY, users)) return false;

    if (nextIndexNumber !== previousIndexNumber) {
      [sessionStorage, localStorage].forEach(function (storage) {
        try {
          const rawSession = storage.getItem(SESSION_KEY);
          const session = rawSession ? JSON.parse(rawSession) : null;
          if (session && String(session.indexNumber) === previousIndexNumber) {
            session.indexNumber = nextIndexNumber;
            storage.setItem(SESSION_KEY, JSON.stringify(session));
          }
        } catch (error) {
          console.error("Could not update the stored session index:", error);
        }
      });
    }

    return true;
  }

  function deleteUser(indexNumber) {
    const users = getUsers();
    const nextUsers = users.filter(function (user) {
      return String(user.indexNumber).toLowerCase() !== String(indexNumber).toLowerCase();
    });
    if (nextUsers.length === users.length) return false;
    return writeJson(USERS_KEY, nextUsers);
  }

  function getUsersList() {
    return getUsers().map(function (user) {
      return {
        id: user.id,
        name: user.name,
        indexNumber: user.indexNumber,
        email: user.email,
        faculty: user.faculty,
        programme: user.programme,
        level: user.level || null,
        studentStatus: user.studentStatus || "",
        role: user.role,
        createdAt: user.createdAt
      };
    });
  }

  function bytesToHex(bytes) {
    return Array.from(bytes)
      .map(function (byte) { return byte.toString(16).padStart(2, "0"); })
      .join("");
  }

  function generateSalt() {
    if (!window.crypto || !window.crypto.getRandomValues) {
      throw new Error("Secure password storage is not supported by this browser.");
    }
    const salt = new Uint8Array(16);
    window.crypto.getRandomValues(salt);
    return bytesToHex(salt);
  }

  async function hashPassword(password, salt) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error("Secure password storage is not supported by this browser.");
    }
    const encoder = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
      "raw",
      encoder.encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const saltBytes = new Uint8Array(
      salt.match(/.{1,2}/g).map(function (pair) { return parseInt(pair, 16); })
    );
    const derived = await window.crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: saltBytes,
        iterations: 100000,
        hash: "SHA-256"
      },
      keyMaterial,
      256
    );
    return bytesToHex(new Uint8Array(derived));
  }

  function saveSession(indexNumber, remember) {
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem(SESSION_KEY, JSON.stringify({ indexNumber: indexNumber }));
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  function getCurrentUser() {
    let session = null;
    try {
      const stored = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      session = stored ? JSON.parse(stored) : null;
    } catch (error) {
      clearSession();
      return null;
    }
    return session ? findUserByIndex(session.indexNumber) : null;
  }

  window.HTUStorage = {
    getUsers: getUsersList,
    findUserByIndex: findUserByIndex,
    findUserByEmail: findUserByEmail,
    addUser: addUser,
    updateUser: updateUser,
    deleteUser: deleteUser,
    generateSalt: generateSalt,
    hashPassword: hashPassword,
    saveSession: saveSession,
    clearSession: clearSession,
    getCurrentUser: getCurrentUser
  };
})();
