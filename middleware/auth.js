function requireLogin(req, res, next) {
    if (!req.session.user) {
        req.session.error = 'Please log in to continue';
        return res.redirect('/login');
    }
    next();
}

function requireAdmin(req, res, next) {
    if (!req.session.user || !req.session.user.is_admin) {
        req.session.error = 'Access denied';
        return res.redirect('/');
    }
    next();
}

function guestOnly(req, res, next) {
    if (req.session.user) {
        return res.redirect('/');
    }
    next();
}

module.exports = { requireLogin, requireAdmin, guestOnly };
