const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { requireLogin } = require('../middleware/auth');

// Checkout page
router.get('/checkout', requireLogin, (req, res) => {
    const items = db.prepare(`
    SELECT ci.*, p.name, p.price, p.image
    FROM cart_items ci 
    JOIN products p ON ci.product_id = p.id 
    WHERE ci.user_id = ?
  `).all(req.session.user.id);

    if (items.length === 0) {
        req.session.error = 'Your cart is empty';
        return res.redirect('/cart');
    }

    const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.user.id);

    res.render('checkout', { items, total, userInfo: user, title: 'Checkout' });
});

// Place order
router.post('/checkout', requireLogin, (req, res) => {
    const { shipping_name, shipping_address, shipping_city, shipping_phone, notes } = req.body;

    const items = db.prepare(`
    SELECT ci.*, p.name as product_name, p.price, p.stock
    FROM cart_items ci 
    JOIN products p ON ci.product_id = p.id 
    WHERE ci.user_id = ?
  `).all(req.session.user.id);

    if (items.length === 0) {
        req.session.error = 'Your cart is empty';
        return res.redirect('/cart');
    }

    const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    const placeOrder = db.transaction(() => {
        // Create order
        const result = db.prepare(`
      INSERT INTO orders (user_id, total, shipping_name, shipping_address, shipping_city, shipping_phone, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.session.user.id, total, shipping_name, shipping_address, shipping_city, shipping_phone, notes || null);

        const orderId = result.lastInsertRowid;

        // Add order items & reduce stock
        for (const item of items) {
            db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, price, quantity)
        VALUES (?, ?, ?, ?, ?)
      `).run(orderId, item.product_id, item.product_name, item.price, item.quantity);

            db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?')
                .run(item.quantity, item.product_id);
        }

        // Clear cart
        db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.session.user.id);

        return orderId;
    });

    try {
        const orderId = placeOrder();
        req.session.success = `Order #${orderId} placed successfully! Payment: Cash on Delivery`;
        res.redirect('/orders');
    } catch (err) {
        req.session.error = 'Failed to place order. Please try again.';
        res.redirect('/checkout');
    }
});

// Order history
router.get('/orders', requireLogin, (req, res) => {
    const orders = db.prepare(`
    SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC
  `).all(req.session.user.id);

    // Get items for each order
    for (const order of orders) {
        order.items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
    }

    res.render('orders', { orders, title: 'My Orders' });
});

module.exports = router;
