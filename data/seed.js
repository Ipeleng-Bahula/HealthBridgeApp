// data/seed.js
//
// Populates data/*.json with demo data. Safe to re-run — it overwrites
// the demo dataset each time. Passwords are bcrypt-hashed; the plaintext
// demo passwords below exist ONLY for this local demo and must never be
// reused for real accounts.

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DATA_DIR = __dirname;

function write(file, data) {
    fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2));
}

const SALT_ROUNDS = 10;
const hash = (pw) => bcrypt.hashSync(pw, SALT_ROUNDS);

const users = [
    {
        id: 'u_patient_1',
        name: 'Sarah Nkosi',
        email: 'patient@demo.health',
        passwordHash: hash('Demo!Patient1'),
        role: 'patient',
        province: 'Gauteng',
        consentGivenAt: new Date().toISOString(),
    },
    {
        id: 'u_doctor_1',
        name: 'Dr. Naledi Mokoena',
        email: 'doctor@demo.health',
        passwordHash: hash('Demo!Doctor1'),
        role: 'doctor',
        province: 'Gauteng',
        consentGivenAt: new Date().toISOString(),
    },
];

const patientRecords = [
    {
        patientId: '8501015800083',
        name: 'Nomvula Khumalo',
        dob: '1958-03-12',
        gender: 'Female',
        homeProvince: 'KwaZulu-Natal',
        allergies: ['Penicillin'],
        chronicConditions: ['Type 2 Diabetes', 'Hypertension'],
        visits: [
            { date: '2026-06-02', province: 'Gauteng', facility: 'HealthBridge Clinic, Pretoria', summary: 'Hypertension review, medication adjusted' },
            { date: '2026-03-18', province: 'KwaZulu-Natal', facility: 'Durban Central Hospital', summary: 'Routine bloodwork, all normal' },
            { date: '2025-11-05', province: 'KwaZulu-Natal', facility: 'Umlazi Community Health Centre', summary: 'Diabetes screening, referred for follow-up' },
        ],
    },
    {
        patientId: '9203127200088',
        name: 'Johannes van der Merwe',
        dob: '1992-03-12',
        gender: 'Male',
        homeProvince: 'Western Cape',
        allergies: ['None recorded'],
        chronicConditions: ['Asthma'],
        visits: [
            { date: '2026-05-14', province: 'Western Cape', facility: 'Cape Town General', summary: 'Asthma review, inhaler prescription renewed' },
            { date: '2025-09-01', province: 'Gauteng', facility: 'HealthBridge Clinic, Pretoria', summary: 'Travel checkup, no concerns' },
        ],
    },
];

write('users.json', users);
write('patientRecords.json', patientRecords);
write('orders.json', []);
write('auditLog.json', []);

console.log('Seed complete.');
console.log('Demo accounts:');
console.log('  Patient login: patient@demo.health / Demo!Patient1');
console.log('  Doctor login:  doctor@demo.health  / Demo!Doctor1');
console.log('Demo patient IDs for Inter-Provincial lookup: 8501015800083, 9203127200088');
