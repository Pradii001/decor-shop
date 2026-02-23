const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const db = require('../db/database');
const { requireAdmin } = require('../middleware/auth');

// Multer for product images
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'public', 'images', 'products')),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '-'))
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// Admin dashboard
router.get('/', requireAdmin, (req, res) => {
    const stats = {
        totalProducts: db.prepare('SELECT COUNT(*) as count FROM products').get().count,
        totalOrders: db.prepare('SELECT COUNT(*) as count FROM orders').get().count,
        totalUsers: db.prepare('SELECT COUNT(*) as count FROM users WHERE is_admin = 0').get().count,
        totalRevenue: db.prepare('SELECT COALESCE(SUM(total), 0) as total FROM orders WHERE status != ?').get('cancelled').total,
        pendingOrders: db.prepare('SELECT COUNT(*) as count FROM orders WHERE status = ?').get('pending').count,
        customOrders: db.prepare('SELECT COUNT(*) as count FROM custom_orders WHERE status = ?').get('pending').count
    };

    const recentOrders = db.prepare(`
    SELECT o.*, u.name as user_name 
    FROM orders o 
    JOIN users u ON o.user_id = u.id 
    ORDER BY o.created_at DESC LIMIT 5
  `).all();

    res.render('admin/dashboard', { stats, recentOrders, title: 'Admin Dashboard' });
});

// Admin products
router.get('/products', requireAdmin, (req, res) => {
    const products = db.prepare(`
    SELECT p.*, c.name as category_name 
    FROM products p 
    LEFT JOIN categories c ON p.category_id = c.id 
    ORDER BY p.created_at DESC
  `).all();
    const categories = db.prepare('SELECT * FROM categories ORDER BY name').all();
    res.render('admin/products', { products, categories, title: 'Manage Products' });
});

// Add product
router.post('/products/add', requireAdmin, upload.single('image'), (req, res) => {
    const { name, description, price, compare_price, category_id, stock, featured, is_custom } = req.body;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const imagePath = req.file ? `/images/products/${req.file.filename}` : '/images/products/placeholder.jpg';

    db.prepare(`
    INSERT INTO products (name, slug, description, price, compare_price, image, category_id, stock, featured, is_custom)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, slug, description, parseFloat(price), parseFloat(compare_price) || null, imagePath, parseInt(category_id), parseInt(stock) || 10, featured ? 1 : 0, is_custom ? 1 : 0);

    req.session.success = 'Product added successfully!';
    res.redirect('/admin/products');
});

// Edit product
router.post('/products/edit/:id', requireAdmin, upload.single('image'), (req, res) => {
    const { name, description, price, compare_price, category_id, stock, featured, is_custom } = req.body;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    if (req.file) {
        db.prepare(`
      UPDATE products SET name=?, slug=?, description=?, price=?, compare_price=?, image=?, category_id=?, stock=?, featured=?, is_custom=? WHERE id=?
    `).run(name, slug, description, parseFloat(price), parseFloat(compare_price) || null, `/images/products/${req.file.filename}`, parseInt(category_id), parseInt(stock), featured ? 1 : 0, is_custom ? 1 : 0, req.params.id);
    } else {
        db.prepare(`
      UPDATE products SET name=?, slug=?, description=?, price=?, compare_price=?, category_id=?, stock=?, featured=?, is_custom=? WHERE id=?
    `).run(name, slug, description, parseFloat(price), parseFloat(compare_price) || null, parseInt(category_id), parseInt(stock), featured ? 1 : 0, is_custom ? 1 : 0, req.params.id);
    }

    req.session.success = 'Product updated!';
    res.redirect('/admin/products');
});

// Delete product
router.post('/products/delete/:id', requireAdmin, (req, res) => {
    db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
    req.session.success = 'Product deleted!';
    res.redirect('/admin/products');
});

// Admin orders
router.get('/orders', requireAdmin, (req, res) => {
    const orders = db.prepare(`
    SELECT o.*, u.name as user_name, u.email as user_email
    FROM orders o 
    JOIN users u ON o.user_id = u.id 
    ORDER BY o.created_at DESC
  `).all();

    for (const order of orders) {
        order.items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
    }

    res.render('admin/orders', { orders, title: 'Manage Orders' });
});

// Update order status
router.post('/orders/status/:id', requireAdmin, (req, res) => {
    const { status } = req.body;
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, req.params.id);
    req.session.success = `Order #${req.params.id} status updated to ${status}`;
    res.redirect('/admin/orders');
});

// Custom orders
router.get('/custom-orders', requireAdmin, (req, res) => {
    const customOrders = db.prepare('SELECT * FROM custom_orders ORDER BY created_at DESC').all();
    res.render('admin/custom-orders', { customOrders, title: 'Custom Orders' });
});

// Update custom order status
router.post('/custom-orders/status/:id', requireAdmin, (req, res) => {
    const { status, admin_notes } = req.body;
    db.prepare('UPDATE custom_orders SET status = ?, admin_notes = ? WHERE id = ?').run(status, admin_notes || null, req.params.id);
    req.session.success = 'Custom order updated!';
    res.redirect('/admin/custom-orders');
});

module.exports = router;
