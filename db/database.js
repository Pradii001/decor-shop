const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcrypt');

const dbPath = path.join(__dirname, 'shop.db');
const db = new Database(dbPath);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    city TEXT,
    is_admin INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    icon TEXT,
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    compare_price REAL,
    image TEXT,
    category_id INTEGER,
    stock INTEGER DEFAULT 10,
    featured INTEGER DEFAULT 0,
    is_custom INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    total REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    payment_method TEXT DEFAULT 'cod',
    shipping_name TEXT,
    shipping_address TEXT,
    shipping_city TEXT,
    shipping_phone TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  CREATE TABLE IF NOT EXISTS custom_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    decoration_type TEXT NOT NULL,
    description TEXT NOT NULL,
    budget_min REAL,
    budget_max REAL,
    deadline TEXT,
    reference_image TEXT,
    status TEXT DEFAULT 'pending',
    admin_notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

// Seed categories
const existingCats = db.prepare('SELECT COUNT(*) as count FROM categories').get();
if (existingCats.count === 0) {
  const insertCat = db.prepare('INSERT INTO categories (name, slug, icon, description) VALUES (?, ?, ?, ?)');
  const categories = [
    ['Wall Art & Frames', 'wall-art', '🖼️', 'Beautiful wall art, paintings, and decorative frames'],
    ['Vases & Planters', 'vases', '🏺', 'Elegant vases, planters, and floral arrangements'],
    ['Candles & Holders', 'candles', '🕯️', 'Scented candles, holders, and aromatherapy products'],
    ['Cushions & Throws', 'cushions', '🛋️', 'Decorative cushions, throw pillows, and blankets'],
    ['Lighting & Lamps', 'lighting', '💡', 'Designer lamps, fairy lights, and ambient lighting'],
    ['Sculptures & Figurines', 'sculptures', '🗿', 'Handcrafted sculptures, figurines, and art pieces'],
    ['Mirrors & Clocks', 'mirrors', '🪞', 'Decorative mirrors, wall clocks, and timepieces'],
    ['Custom Decorations', 'custom', '✨', 'Personalized and custom-made decoration services']
  ];
  for (const cat of categories) {
    insertCat.run(...cat);
  }
}

// Seed products
const existingProds = db.prepare('SELECT COUNT(*) as count FROM products').get();
if (existingProds.count === 0) {
  const insertProd = db.prepare(`INSERT INTO products (name, slug, description, price, compare_price, image, category_id, stock, featured, is_custom) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const products = [
    // Wall Art
    ['Abstract Gold Canvas', 'abstract-gold-canvas', 'Stunning abstract canvas painting with gold leaf accents. Hand-painted on premium cotton canvas, perfect for modern living rooms.', 2499, 3499, '/images/products/wall-art-1.jpg', 1, 15, 1, 0],
    ['Boho Macrame Wall Hanging', 'boho-macrame-wall-hanging', 'Handwoven macrame wall hanging in natural cotton. Adds warmth and texture to any wall space.', 1299, 1799, '/images/products/wall-art-2.jpg', 1, 20, 0, 0],
    ['Geometric Metal Wall Art', 'geometric-metal-wall-art', 'Modern geometric metal wall sculpture in matte black finish. Makes a bold statement piece.', 3499, 4999, '/images/products/wall-art-3.jpg', 1, 8, 1, 0],

    // Vases
    ['Ceramic Moon Vase', 'ceramic-moon-vase', 'Elegant crescent moon shaped ceramic vase with matte white finish. Perfect for dried flowers and pampas grass.', 1899, 2499, '/images/products/vase-1.jpg', 2, 12, 1, 0],
    ['Terracotta Ribbed Planter', 'terracotta-ribbed-planter', 'Artisan terracotta planter with ribbed texture. Drainage hole included. Great for indoor plants.', 899, 1299, '/images/products/vase-2.jpg', 2, 25, 0, 0],
    ['Glass Bubble Vase Set', 'glass-bubble-vase-set', 'Set of 3 clear glass bubble vases in varying sizes. Minimalist design for fresh flower arrangements.', 1599, null, '/images/products/vase-3.jpg', 2, 18, 0, 0],

    // Candles
    ['Luxury Soy Candle Set', 'luxury-soy-candle-set', 'Set of 3 hand-poured soy wax candles in amber glass jars. Scents: Vanilla Bean, Sandalwood, and Lavender.', 1499, 1999, '/images/products/candle-1.jpg', 3, 30, 1, 0],
    ['Brass Geometric Candle Holder', 'brass-geometric-holder', 'Stunning brass candle holder with geometric design. Holds standard taper candles. Set of 2.', 1199, 1599, '/images/products/candle-2.jpg', 3, 14, 0, 0],

    // Cushions
    ['Velvet Cushion Cover Set', 'velvet-cushion-set', 'Set of 4 premium velvet cushion covers in earthy tones: Terracotta, Sage, Mustard, and Cream. 18x18 inches.', 1799, 2499, '/images/products/cushion-1.jpg', 4, 22, 1, 0],
    ['Moroccan Tufted Throw Pillow', 'moroccan-tufted-pillow', 'Handcrafted Moroccan-style tufted throw pillow with tassel details. Boho chic aesthetic.', 999, 1399, '/images/products/cushion-2.jpg', 4, 16, 0, 0],

    // Lighting
    ['Rattan Pendant Lamp', 'rattan-pendant-lamp', 'Natural rattan pendant lamp with woven design. Creates beautiful shadow patterns. E27 bulb compatible.', 2799, 3999, '/images/products/lamp-1.jpg', 5, 10, 1, 0],
    ['LED Fairy Light Curtain', 'led-fairy-curtain', 'Warm white LED fairy light curtain, 3x3 meters. USB powered with 8 lighting modes. Perfect for bedrooms.', 699, 999, '/images/products/lamp-2.jpg', 5, 40, 0, 0],
    ['Minimalist Table Lamp', 'minimalist-table-lamp', 'Sleek concrete base table lamp with linen shade. Touch dimmer control. Modern Scandinavian design.', 2199, null, '/images/products/lamp-3.jpg', 5, 12, 0, 0],

    // Sculptures
    ['Abstract Face Sculpture', 'abstract-face-sculpture', 'Resin abstract face sculpture in matte white. Artistic centerpiece for bookshelves and console tables.', 1699, 2299, '/images/products/sculpture-1.jpg', 6, 9, 0, 0],
    ['Marble Effect Bookends', 'marble-effect-bookends', 'Heavy-duty marble effect bookends with gold accent. Functional art for your bookshelf.', 1399, null, '/images/products/sculpture-2.jpg', 6, 20, 1, 0],

    // Mirrors & Clocks
    ['Sunburst Gold Mirror', 'sunburst-gold-mirror', 'Large sunburst mirror with gold metal frame. 36-inch diameter. Statement piece for entryways.', 4999, 6499, '/images/products/mirror-1.jpg', 7, 6, 1, 0],
    ['Minimalist Silent Wall Clock', 'minimalist-wall-clock', 'Modern minimalist wall clock with silent sweep movement. 12-inch diameter. Available in black and wood.', 1299, 1799, '/images/products/clock-1.jpg', 7, 15, 0, 0],

    // Custom
    ['Custom Wall Mural Design', 'custom-wall-mural', 'Get a custom wall mural designed and installed by our artists. Personalized to your space and style.', 9999, 14999, '/images/products/custom-1.jpg', 8, 99, 1, 1],
    ['Custom Table Centerpiece', 'custom-table-centerpiece', 'Bespoke table centerpiece crafted to match your dining or living space theme. Premium materials.', 4999, 7999, '/images/products/custom-2.jpg', 8, 99, 0, 1],
  ];

  for (const prod of products) {
    insertProd.run(...prod);
  }
}

// Seed admin user
const existingAdmin = db.prepare('SELECT COUNT(*) as count FROM users WHERE is_admin = 1').get();
if (existingAdmin.count === 0) {
  const hashedPw = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (name, email, password, is_admin) VALUES (?, ?, ?, ?)').run('Admin', 'admin@decorshop.com', hashedPw, 1);
}

module.exports = db;
