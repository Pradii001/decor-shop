const express = require('express');
const router = express.Router();
const db = require('../db/database');

// Product catalog
router.get('/products', (req, res) => {
    const { category, search, sort } = req.query;

    let query = `
    SELECT p.*, c.name as category_name, c.slug as category_slug
    FROM products p 
    LEFT JOIN categories c ON p.category_id = c.id 
    WHERE 1=1
  `;
    const params = [];

    if (category) {
        query += ' AND c.slug = ?';
        params.push(category);
    }

    if (search) {
        query += ' AND (p.name LIKE ? OR p.description LIKE ?)';
        params.push(`%${search}%`, `%${search}%`);
    }

    switch (sort) {
        case 'price-low':
            query += ' ORDER BY p.price ASC';
            break;
        case 'price-high':
            query += ' ORDER BY p.price DESC';
            break;
        case 'newest':
            query += ' ORDER BY p.created_at DESC';
            break;
        default:
            query += ' ORDER BY p.featured DESC, p.created_at DESC';
    }

    const products = db.prepare(query).all(...params);
    const categories = db.prepare('SELECT * FROM categories ORDER BY name').all();

    res.render('products', {
        products,
        categories,
        currentCategory: category || '',
        currentSearch: search || '',
        currentSort: sort || '',
        title: 'Products'
    });
});

// Product detail
router.get('/products/:slug', (req, res) => {
    const product = db.prepare(`
    SELECT p.*, c.name as category_name, c.slug as category_slug
    FROM products p 
    LEFT JOIN categories c ON p.category_id = c.id 
    WHERE p.slug = ?
  `).get(req.params.slug);

    if (!product) {
        return res.status(404).render('404', { title: 'Product Not Found' });
    }

    const related = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM products p 
    LEFT JOIN categories c ON p.category_id = c.id 
    WHERE p.category_id = ? AND p.id != ? 
    LIMIT 4
  `).all(product.category_id, product.id);

    res.render('product-detail', { product, related, title: product.name });
});

module.exports = router;
