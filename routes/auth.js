const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const db = require('../db/database');
const { guestOnly } = require('../middleware/auth');

// Login page
router.get('/login', guestOnly, (req, res) => {
    res.render('login', { title: 'Login' });
});

// Login handler
router.post('/login', guestOnly, async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

        if (!user) {
            req.session.error = 'Invalid email or password';
            return res.redirect('/login');
        }

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            req.session.error = 'Invalid email or password';
            return res.redirect('/login');
        }

        req.session.user = {
            id: user.id,
            name: user.name,
            email: user.email,
            is_admin: user.is_admin
        };

        req.session.success = `Welcome back, ${user.name}!`;
        res.redirect(user.is_admin ? '/admin' : '/');
    } catch (err) {
        req.session.error = 'Something went wrong';
        res.redirect('/login');
    }
});

// Register page
router.get('/register', guestOnly, (req, res) => {
    res.render('register', { title: 'Register' });
});

// Register handler
router.post('/register', guestOnly, async (req, res) => {
    try {
        const { name, email, password, confirm_password, phone } = req.body;

        if (password !== confirm_password) {
            req.session.error = 'Passwords do not match';
            return res.redirect('/register');
        }

        if (password.length < 6) {
            req.session.error = 'Password must be at least 6 characters';
            return res.redirect('/register');
        }

        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        if (existing) {
            req.session.error = 'Email already registered';
            return res.redirect('/register');
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        db.prepare('INSERT INTO users (name, email, password, phone) VALUES (?, ?, ?, ?)').run(name, email, hashedPassword, phone || null);

        req.session.success = 'Account created! Please log in.';
        res.redirect('/login');
    } catch (err) {
        req.session.error = 'Something went wrong';
        res.redirect('/register');
    }
});

// Logout
router.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

module.exports = router;
