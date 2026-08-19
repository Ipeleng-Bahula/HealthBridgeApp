// server.js
const path = require('path');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');

const store = require('./data/store');
const { requireAuth, requireRole } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
    secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        maxAge: 1000 * 60 * 60 * 8, // 8 hours
        // secure: true, // enable once served over HTTPS in production
    },
}));

// Make the logged-in user available to every view without passing it
// through every single res.render call.
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});

// ---------- Public routes ----------

app.get('/', (req, res) => {
    if (req.session.user) return res.redirect('/HealthBridge.html');
    res.render('landing');
});

app.get('/Login.html', (req, res) => {
    if (req.session.user) return res.redirect('/HealthBridge.html');
    res.render('login', { error: null });
});

app.post('/login', (req, res) => {
    const { email, password, role } = req.body;
    const user = store.findUserByEmail(email || '');

    if (!user || user.role !== role || !bcrypt.compareSync(password || '', user.passwordHash)) {
        return res.status(401).render('login', { error: 'Incorrect email, password, or account type.' });
    }

    req.session.user = { id: user.id, name: user.name, role: user.role, province: user.province };
    const dest = req.session.returnTo || '/HealthBridge.html';
    delete req.session.returnTo;
    res.redirect(dest);
});

app.post('/logout', (req, res) => {
    req.session.destroy(() => res.redirect('/Login.html'));
});

// A handful of legacy in-page links are plain <a> tags rather than the
// POST form in the navbar; support GET here too so they actually end
// the session instead of just navigating to the login screen.
app.get('/logout', (req, res) => {
    req.session.destroy(() => res.redirect('/Login.html'));
});

app.get('/Signup.html', (req, res) => {
    if (req.session.user) return res.redirect('/HealthBridge.html');
    res.render('signup', { error: null });
});

app.post('/signup', (req, res) => {
    const { name, email, province, password, consent } = req.body;

    if (!name || !email || !province || !password || password.length < 8) {
        return res.status(400).render('signup', { error: 'Please fill in every field with a password of at least 8 characters.' });
    }
    if (!consent) {
        return res.status(400).render('signup', { error: 'You must consent to data processing to create an account.' });
    }
    if (store.findUserByEmail(email)) {
        return res.status(400).render('signup', { error: 'An account with that email already exists.' });
    }

    const user = {
        id: 'u_' + Date.now(),
        name,
        email,
        province,
        passwordHash: bcrypt.hashSync(password, 10),
        role: 'patient', // self-signup is patient-only; doctor accounts are provisioned separately
        consentGivenAt: new Date().toISOString(),
    };
    store.saveUser(user);

    req.session.user = { id: user.id, name: user.name, role: user.role, province: user.province };
    res.redirect('/HealthBridge.html');
});

app.get('/Privacy-Policy.html', (req, res) => res.render('privacy-policy'));

// ---------- Authenticated (any role) routes ----------

app.get('/HealthBridge.html', requireAuth, (req, res) => res.render('healthbridge'));
app.get('/Checking_a_doctor.html', requireAuth, (req, res) => res.render('checking_a_doctor'));
app.get('/Rural_Health.html', requireAuth, (req, res) => res.render('rural_health'));
app.get('/Undocumented_Patient_Care.html', requireAuth, (req, res) => res.render('undocumented_patient_care'));
app.get('/Ambulance.html', requireAuth, (req, res) => res.render('ambulance'));
app.get('/Book_Appointment.html', requireAuth, (req, res) => res.render('book_appointment'));
app.get('/Virtual_Consultation.html', requireAuth, (req, res) => res.render('virtual_consultation'));

app.get('/Medicine_Delivery.html', requireAuth, (req, res) => {
    const orders = store.getOrdersForUser(req.session.user.id);
    res.render('medicine_delivery', { orders });
});

app.post('/api/orders', requireAuth, (req, res) => {
    const { medNames, deliveryAddress, deliveryTime } = req.body;
    if (!medNames || !deliveryAddress) {
        return res.status(400).redirect('/Medicine_Delivery.html');
    }
    store.addOrder({
        id: 'HB-' + Math.floor(10000 + Math.random() * 89999),
        userId: req.session.user.id,
        medNames,
        deliveryAddress,
        deliveryTime: deliveryTime || 'As soon as possible',
        placedAt: new Date().toISOString(),
    });
    res.redirect('/Medicine_Delivery.html');
});

app.get('/Profile.html', requireAuth, (req, res) => {
    const fullUser = store.findUserById(req.session.user.id);
    const orderCount = store.getOrdersForUser(req.session.user.id).length;
    const lookupCount = store.getAuditLogForDoctor(req.session.user.id).length;
    res.render('profile', {
        email: fullUser ? fullUser.email : '',
        orderCount,
        lookupCount,
    });
});

app.get('/Settings.html', requireAuth, (req, res) => {
    const fullUser = store.findUserById(req.session.user.id);
    res.render('settings', {
        email: fullUser ? fullUser.email : '',
        profileSuccess: false,
        passwordSuccess: false,
        passwordError: null,
    });
});

app.post('/api/settings/profile', requireAuth, (req, res) => {
    const { name, province } = req.body;
    if (!name || !province) return res.redirect('/Settings.html');

    store.updateUser(req.session.user.id, { name, province });

    // Keep the session copy in sync so the navbar/avatar reflect the change
    // immediately, without requiring the person to log in again.
    req.session.user.name = name;
    req.session.user.province = province;

    const fullUser = store.findUserById(req.session.user.id);
    res.render('settings', {
        email: fullUser ? fullUser.email : '',
        profileSuccess: true,
        passwordSuccess: false,
        passwordError: null,
    });
});

app.post('/api/settings/password', requireAuth, (req, res) => {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    const fullUser = store.findUserById(req.session.user.id);

    const renderWithError = (msg) => res.status(400).render('settings', {
        email: fullUser ? fullUser.email : '',
        profileSuccess: false,
        passwordSuccess: false,
        passwordError: msg,
    });

    if (!fullUser || !bcrypt.compareSync(currentPassword || '', fullUser.passwordHash)) {
        return renderWithError('Your current password is incorrect.');
    }
    if (!newPassword || newPassword.length < 8) {
        return renderWithError('Your new password must be at least 8 characters.');
    }
    if (newPassword !== confirmPassword) {
        return renderWithError('New password and confirmation do not match.');
    }

    store.updateUser(req.session.user.id, { passwordHash: bcrypt.hashSync(newPassword, 10) });

    res.render('settings', {
        email: fullUser.email,
        profileSuccess: false,
        passwordSuccess: true,
        passwordError: null,
    });
});

// ---------- Doctor-only routes ----------

app.get('/Queue_Management.html', requireRole('doctor'), (req, res) => res.render('queue_management'));

app.get('/Inter_Provincial_Data.html', requireRole('doctor'), (req, res) => {
    res.render('inter_provincial_data', { record: null, auditEntries: [], error: null, lastSearch: null });
});

app.post('/Inter_Provincial_Data.html', requireRole('doctor'), (req, res) => {
    const { patientId, reason } = req.body;
    const record = store.findPatientRecordById((patientId || '').trim());

    if (!record) {
        return res.render('inter_provincial_data', {
            record: null,
            auditEntries: [],
            error: `No record found for patient ID "${patientId}". Try one of the demo IDs listed above.`,
            lastSearch: { patientId },
        });
    }

    // Real accountability logging, not a static mock — this is what makes
    // the "every lookup is logged" claim on the page actually true.
    store.addAuditEntry({
        patientId: record.patientId,
        doctorId: req.session.user.id,
        doctorName: req.session.user.name,
        doctorProvince: req.session.user.province,
        reason,
        timestamp: new Date().toISOString(),
    });

    const auditEntries = store.getAuditLogForPatient(record.patientId);
    res.render('inter_provincial_data', { record, auditEntries, error: null, lastSearch: { patientId } });
});

// ---------- 404 ----------
app.use((req, res) => {
    res.status(404).send(`<h1>404</h1><p>${req.path} was not found.</p><a href="/HealthBridge.html">Go home</a>`);
});

app.listen(PORT, () => {
    console.log(`HealthBridge running at http://localhost:${PORT}`);
});
