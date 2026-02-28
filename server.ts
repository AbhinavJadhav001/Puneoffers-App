import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("puneoffers.db");
db.pragma("foreign_keys = ON");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    role TEXT DEFAULT 'customer',
    name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  INSERT OR IGNORE INTO users (id, email, role, name) 
  VALUES (1, 'demo@puneoffers.com', 'owner', 'Demo Owner');

  CREATE TABLE IF NOT EXISTS shops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER,
    name TEXT,
    category TEXT,
    address TEXT,
    lat REAL,
    lng REAL,
    verified INTEGER DEFAULT 0,
    FOREIGN KEY(owner_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS offers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER,
    title TEXT,
    description TEXT,
    image_url TEXT,
    category TEXT,
    expires_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    views INTEGER DEFAULT 0,
    FOREIGN KEY(shop_id) REFERENCES shops(id)
  );

  CREATE TABLE IF NOT EXISTS bookmarks (
    user_id INTEGER,
    offer_id INTEGER,
    PRIMARY KEY(user_id, offer_id)
  );

  CREATE TABLE IF NOT EXISTS ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    offer_id INTEGER,
    rating INTEGER CHECK(rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(offer_id) REFERENCES offers(id),
    UNIQUE(user_id, offer_id)
  );

  CREATE TABLE IF NOT EXISTS stock_updates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER,
    image_url TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(shop_id) REFERENCES shops(id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/offers", (req, res) => {
    const { category, lat, lng } = req.query;
    // Simple query for now, in real app we'd use Haversine formula for distance
    let query = "SELECT offers.*, shops.name as shop_name, shops.address as shop_address, shops.lat, shops.lng FROM offers JOIN shops ON offers.shop_id = shops.id WHERE expires_at > datetime('now')";
    const params = [];

    if (category && category !== 'All') {
      query += " AND offers.category = ?";
      params.push(category);
    }

    query += " ORDER BY created_at DESC";
    
    const offers = db.prepare(`
      SELECT 
        offers.*, 
        shops.name as shop_name, 
        shops.address as shop_address, 
        shops.lat, 
        shops.lng,
        COALESCE(AVG(ratings.rating), 0) as avg_rating,
        COUNT(ratings.id) as rating_count
      FROM offers 
      JOIN shops ON offers.shop_id = shops.id 
      LEFT JOIN ratings ON offers.id = ratings.offer_id
      WHERE expires_at > datetime('now')
      ${category && category !== 'All' ? 'AND offers.category = ?' : ''}
      GROUP BY offers.id
      ORDER BY created_at DESC
    `).all(...params);
    res.json(offers);
  });

  app.post("/api/ratings", (req, res) => {
    const { user_id, offer_id, rating, comment } = req.body;
    try {
      const info = db.prepare(`
        INSERT INTO ratings (user_id, offer_id, rating, comment)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, offer_id) DO UPDATE SET
          rating = excluded.rating,
          comment = excluded.comment
      `).run(user_id, offer_id, rating, comment);
      res.json({ id: info.lastInsertRowid });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/offers", (req, res) => {
    const { shop_id, title, description, image_url, category, duration_hours } = req.body;
    const expires_at = new Date(Date.now() + duration_hours * 60 * 60 * 1000).toISOString();
    
    const info = db.prepare(`
      INSERT INTO offers (shop_id, title, description, image_url, category, expires_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(shop_id, title, description, image_url, category, expires_at);
    
    res.json({ id: info.lastInsertRowid });
  });

  app.get("/api/stock", (req, res) => {
    const stock = db.prepare(`
      SELECT stock_updates.*, shops.name as shop_name, shops.address as shop_address
      FROM stock_updates
      JOIN shops ON stock_updates.shop_id = shops.id
      ORDER BY created_at DESC
      LIMIT 20
    `).all();
    res.json(stock);
  });

  app.post("/api/stock", (req, res) => {
    const { shop_id, image_url, description } = req.body;
    const info = db.prepare(`
      INSERT INTO stock_updates (shop_id, image_url, description)
      VALUES (?, ?, ?)
    `).run(shop_id, image_url, description);
    res.json({ id: info.lastInsertRowid });
  });

  app.get("/api/shops/:ownerId", (req, res) => {
    const shop = db.prepare("SELECT * FROM shops WHERE owner_id = ?").get(req.params.ownerId);
    res.json(shop || null);
  });

  app.post("/api/shops", (req, res) => {
    const { owner_id, name, category, address, lat, lng } = req.body;
    const info = db.prepare(`
      INSERT INTO shops (owner_id, name, category, address, lat, lng)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(owner_id, name, category, address, lat, lng);
    res.json({ id: info.lastInsertRowid });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
