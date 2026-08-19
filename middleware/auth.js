// middleware/auth.js

function requireAuth(req, res, next) {
    if (req.session && req.session.user) return next();
    req.session.returnTo = req.originalUrl;
    return res.redirect('/Login.html');
}

function requireRole(role) {
    return (req, res, next) => {
        if (!req.session || !req.session.user) {
            req.session.returnTo = req.originalUrl;
            return res.redirect('/Login.html');
        }
        if (req.session.user.role !== role) {
            return res.status(403).render('access-denied', {
                user: req.session.user,
                requiredRole: role,
            });
        }
        return next();
    };
}

module.exports = { requireAuth, requireRole };
