const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { requireLogin } = require('../middleware/auth');

// View cart
router.get('/cart', requireLogin, (req, res) => {
    const items = db.prepare(`
    SELECT ci.*, p.name, p.price, p.image, p.stock, p.slug
    FROM cart_items ci 
    JOIN products p ON ci.product_id = p.id 
    WHERE ci.user_id = ?
  `).all(req.session.user.id);

    const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    res.render('cart', { items, total, title: 'Shopping Cart' });
});

// Add to cart
router.post('/cart/add', requireLogin, (req, res) => {
    const { product_id, quantity } = req.body;
    const qty = parseInt(quantity) || 1;

    const existing = db.prepare('SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?')
        .get(req.session.user.id, product_id);

    if (existing) {
        db.prepare('UPDATE cart_items SET quantity = quantity + ? WHERE id = ?')
            .run(qty, existing.id);
    } else {
        db.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)')
            .run(req.session.user.id, product_id, qty);
    }

    req.session.success = 'Item added to cart!';

    // If AJAX request
    if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
        const cartCount = db.prepare('SELECT COALESCE(SUM(quantity), 0) as count FROM cart_items WHERE user_id = ?')
            .get(req.session.user.id);
        return res.json({ success: true, cartCount: cartCount.count });
    }

    res.redirect('back');
});

// Update cart quantity
router.post('/cart/update', requireLogin, (req, res) => {
    const { item_id, quantity } = req.body;
    const qty = parseInt(quantity);

    if (qty <= 0) {
        db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?')
            .run(item_id, req.session.user.id);
    } else {
        db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?')
            .run(qty, item_id, req.session.user.id);
    }

    res.redirect('/cart');
});

// Remove from cart
router.post('/cart/remove', requireLogin, (req, res) => {
    const { item_id } = req.body;
    db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?')
        .run(item_id, req.session.user.id);

    req.session.success = 'Item removed from cart';
    res.redirect('/cart');
});

module.exports = router;
