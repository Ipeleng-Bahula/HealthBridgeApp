// data/store.js
//
// Lightweight JSON-file "database" for the demo/dev build.
// This is intentionally simple so the project stays runnable without
// provisioning a real database. Swap this module out for a real
// database client (Postgres, Mongo, etc.) before handling real patient
// data — see README.md "Moving beyond the demo store" section.

const fs = require('fs');
const path = require('path');

const DATA_DIR = __dirname;
const FILES = {
    users: path.join(DATA_DIR, 'users.json'),
    patientRecords: path.join(DATA_DIR, 'patientRecords.json'),
    orders: path.join(DATA_DIR, 'orders.json'),
    auditLog: path.join(DATA_DIR, 'auditLog.json'),
};

function readJSON(file) {
    if (!fs.existsSync(file)) return [];
    const raw = fs.readFileSync(file, 'utf-8').trim();
    if (!raw) return [];
    return JSON.parse(raw);
}

function writeJSON(file, data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

// ---- Users ----
function getUsers() {
    return readJSON(FILES.users);
}

function findUserByEmail(email) {
    return getUsers().find(u => u.email.toLowerCase() === String(email).toLowerCase());
}

function findUserById(id) {
    return getUsers().find(u => u.id === id);
}

function saveUser(user) {
    const users = getUsers();
    users.push(user);
    writeJSON(FILES.users, users);
    return user;
}

function updateUser(userId, updates) {
    const users = getUsers();
    const idx = users.findIndex(u => u.id === userId);
    if (idx === -1) return null;
    users[idx] = { ...users[idx], ...updates };
    writeJSON(FILES.users, users);
    return users[idx];
}

// ---- Patient records (used by Inter-Provincial Data lookup) ----
function getPatientRecords() {
    return readJSON(FILES.patientRecords);
}

function findPatientRecordById(patientId) {
    return getPatientRecords().find(r => r.patientId === patientId);
}

// ---- Medicine delivery orders ----
function getOrdersForUser(userId) {
    return readJSON(FILES.orders).filter(o => o.userId === userId);
}

function addOrder(order) {
    const orders = readJSON(FILES.orders);
    orders.unshift(order);
    writeJSON(FILES.orders, orders);
    return order;
}

// ---- Audit log (POPIA-style access accountability) ----
function getAuditLogForPatient(patientId) {
    return readJSON(FILES.auditLog)
        .filter(a => a.patientId === patientId)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

function getAuditLogForDoctor(doctorId) {
    return readJSON(FILES.auditLog)
        .filter(a => a.doctorId === doctorId)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

function addAuditEntry(entry) {
    const log = readJSON(FILES.auditLog);
    log.push(entry);
    writeJSON(FILES.auditLog, log);
    return entry;
}

module.exports = {
    getUsers,
    findUserByEmail,
    findUserById,
    saveUser,
    updateUser,
    getPatientRecords,
    findPatientRecordById,
    getOrdersForUser,
    addOrder,
    getAuditLogForPatient,
    getAuditLogForDoctor,
    addAuditEntry,
};
