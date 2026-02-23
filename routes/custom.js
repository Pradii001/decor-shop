const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const db = require('../db/database');

// Multer setup for reference images
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '-'))
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// Custom order form
router.get('/custom-order', (req, res) => {
    res.render('custom-order', { title: 'Custom Decoration Order' });
});

// Submit custom order
router.post('/custom-order', upload.single('reference_image'), (req, res) => {
    const { name, email, phone, decoration_type, description, budget_min, budget_max, deadline } = req.body;

    const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

    db.prepare(`
    INSERT INTO custom_orders (user_id, name, email, phone, decoration_type, description, budget_min, budget_max, deadline, reference_image)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
        req.session.user ? req.session.user.id : null,
        name, email, phone, decoration_type, description,
        parseFloat(budget_min) || null, parseFloat(budget_max) || null,
        deadline || null, imagePath
    );

    req.session.success = 'Your custom decoration request has been submitted! We\'ll contact you within 24 hours.';
    res.redirect('/custom-order');
});

module.exports = router;
