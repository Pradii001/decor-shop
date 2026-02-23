require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const path = require('path');
const db = require('./db/database');

const ejsMate = require('ejs-mate');

const app = express();
const PORT = process.env.PORT || 3000;

// View engine
app.engine('ejs', ejsMate);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Session
app.use(session({
    store: new SQLiteStore({ db: 'sessions.db', dir: path.join(__dirname, 'db') }),
    secret: process.env.SESSION_SECRET || 'decor-shop-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        httpOnly: true
    }
}));

// Flash messages middleware
app.use((req, res, next) => {
    res.locals.success = req.session.success;
    res.locals.error = req.session.error;
    delete req.session.success;
    delete req.session.error;
    next();
});

// User & cart count middleware
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    if (req.session.user) {
        const cartCount = db.prepare('SELECT COALESCE(SUM(quantity), 0) as count FROM cart_items WHERE user_id = ?').get(req.session.user.id);
        res.locals.cartCount = cartCount.count;
    } else {
        res.locals.cartCount = 0;
    }
    next();
});

// Routes
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const customRoutes = require('./routes/custom');
const adminRoutes = require('./routes/admin');

app.use('/', authRoutes);
app.use('/', productRoutes);
app.use('/', cartRoutes);
app.use('/', orderRoutes);
app.use('/', customRoutes);
app.use('/admin', adminRoutes);

// Home page
app.get('/', (req, res) => {
    const featured = db.prepare(`
    SELECT p.*, c.name as category_name 
    FROM products p 
    LEFT JOIN categories c ON p.category_id = c.id 
    WHERE p.featured = 1 
    ORDER BY p.created_at DESC 
    LIMIT 8
  `).all();

    const categories = db.prepare('SELECT * FROM categories ORDER BY name').all();

    res.render('index', { featured, categories, title: 'Home' });
});

// 404
app.use((req, res) => {
    res.status(404).render('404', { title: 'Page Not Found' });
});

app.listen(PORT, () => {
    console.log(`🏠 DecorShop running at http://localhost:${PORT}`);
});
