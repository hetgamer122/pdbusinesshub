import express, { Request, Response, NextFunction } from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import { fileURLToPath } from "url";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import fs from "fs";
import { WebSocketServer, WebSocket } from "ws";
import http from "http";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("shop.db");
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key-123";

// Ensure uploads directory exists
const uploadDir = path.join(process.cwd(), "public", "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'user' -- 'user' or 'admin'
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    image TEXT,
    category TEXT,
    is_custom INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    mobile_number TEXT,
    address TEXT,
    total_amount REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER,
    product_id INTEGER,
    quantity INTEGER,
    price REAL,
    FOREIGN KEY(order_id) REFERENCES orders(id),
    FOREIGN KEY(product_id) REFERENCES products(id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
`);

// Initialize settings if empty
const settingsCount = db.prepare("SELECT COUNT(*) as count FROM settings").get() as { count: number };
if (settingsCount.count === 0) {
  const insertSetting = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)");
  insertSetting.run("logo", "/logo.png");
  insertSetting.run("co_founders", JSON.stringify(["Het Sojitra", "Kirtan Pansuriya"]));
  insertSetting.run("owners", JSON.stringify(["Pal Ghelani", "Dirgh Kalathiya"]));
}

// Migration: Ensure mobile_number column exists in orders table
try {
  db.prepare("SELECT mobile_number FROM orders LIMIT 1").get();
} catch (err: any) {
  if (err.message.includes("no such column")) {
    db.prepare("ALTER TABLE orders ADD COLUMN mobile_number TEXT").run();
  }
}

// Migration: Ensure user_id column exists in orders table
try {
  db.prepare("SELECT user_id FROM orders LIMIT 1").get();
} catch (err: any) {
  if (err.message.includes("no such column: user_id")) {
    console.log("Adding user_id column to orders table...");
    db.exec("ALTER TABLE orders ADD COLUMN user_id INTEGER REFERENCES users(id)");
  }
}

// Migration: Ensure address column exists in orders table
try {
  db.prepare("SELECT address FROM orders LIMIT 1").get();
} catch (err: any) {
  if (err.message.includes("no such column: address")) {
    console.log("Adding address column to orders table...");
    db.exec("ALTER TABLE orders ADD COLUMN address TEXT");
  }
}

// Migration: Ensure is_custom column exists in products table
try {
  db.prepare("SELECT is_custom FROM products LIMIT 1").get();
} catch (err: any) {
  if (err.message.includes("no such column: is_custom")) {
    console.log("Adding is_custom column to products table...");
    db.exec("ALTER TABLE products ADD COLUMN is_custom INTEGER DEFAULT 0");
  }
}

// Seed initial products if empty
const productCount = db.prepare("SELECT COUNT(*) as count FROM products").get() as { count: number };
if (productCount.count === 0) {
  const insertProduct = db.prepare("INSERT INTO products (name, description, price, image, category, is_custom) VALUES (?, ?, ?, ?, ?, 0)");
  const products = [
    ["Premium Wireless Headphones", "High-quality sound with noise cancellation.", 24999.00, "https://picsum.photos/seed/headphones/400/400", "Electronics"],
    ["Smart Watch Series 5", "Track your fitness and stay connected.", 15999.00, "https://picsum.photos/seed/watch/400/400", "Electronics"],
    ["Leather Weekend Bag", "Spacious and stylish for your travels.", 8999.00, "https://picsum.photos/seed/bag/400/400", "Accessories"],
    ["Minimalist Desk Lamp", "Adjustable brightness for your workspace.", 3499.00, "https://picsum.photos/seed/lamp/400/400", "Home"],
    ["Organic Cotton T-Shirt", "Soft, breathable, and sustainably made.", 1299.00, "https://picsum.photos/seed/shirt/400/400", "Apparel"],
    ["Mechanical Keyboard", "Tactile feedback for faster typing.", 7499.00, "https://picsum.photos/seed/keyboard/400/400", "Electronics"],
  ];
  products.forEach(p => insertProduct.run(...p));
}

// Seed default admin if not exists (Updated credentials)
const adminEmail = "admin346@gmail.com";
const adminPassword = "admin123";
const adminExists = db.prepare("SELECT * FROM users WHERE email = ?").get(adminEmail);
if (!adminExists) {
  const hashedPassword = bcrypt.hashSync(adminPassword, 10);
  db.prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)").run("Admin", adminEmail, hashedPassword, "admin");
}

// Auth Middleware
const authenticate = (req: any, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid token" });
  }
};

const isAdmin = (req: any, res: Response, next: NextFunction) => {
  if (req.user?.role !== "admin") return res.status(403).json({ error: "Forbidden" });
  next();
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use("/uploads", express.static(uploadDir));

  // Auth Routes
  app.post("/api/auth/register", (req, res) => {
    const { name, email, password } = req.body;
    try {
      const hashedPassword = bcrypt.hashSync(password, 10);
      const result = db.prepare("INSERT INTO users (name, email, password) VALUES (?, ?, ?)").run(name, email, hashedPassword);
      const user = { id: result.lastInsertRowid, name, email, role: "user" };
      const token = jwt.sign(user, JWT_SECRET, { expiresIn: "7d" });
      res.status(201).json({ user, token });
    } catch (err: any) {
      if (err.code === "SQLITE_CONSTRAINT") {
        res.status(400).json({ error: "Email already exists" });
      } else {
        res.status(500).json({ error: "Registration failed" });
      }
    }
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const { password: _, ...userWithoutPassword } = user;
    const token = jwt.sign(userWithoutPassword, JWT_SECRET, { expiresIn: "7d" });
    res.json({ user: userWithoutPassword, token });
  });

  app.get("/api/auth/me", authenticate, (req: any, res) => {
    res.json(req.user);
  });

  // Settings Routes
  app.get("/api/settings", (req, res) => {
    const settings = db.prepare("SELECT * FROM settings").all() as { key: string, value: string }[];
    const result: any = {};
    settings.forEach(s => {
      try {
        result[s.key] = JSON.parse(s.value);
      } catch {
        result[s.key] = s.value;
      }
    });
    res.json(result);
  });

  app.post("/api/admin/settings", authenticate, isAdmin, (req, res) => {
    const { key, value } = req.body;
    try {
      const valStr = typeof value === "string" ? value : JSON.stringify(value);
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, valStr);
      res.json({ message: "Setting updated" });
    } catch (err) {
      res.status(500).json({ error: "Failed to update setting" });
    }
  });

  // API Routes
  app.get("/api/products", (req, res) => {
    const products = db.prepare("SELECT * FROM products").all();
    res.json(products);
  });

  app.post("/api/orders", async (req: any, res) => {
    const { customer_name, customer_email, mobile_number, address, items, total_amount, user_id } = req.body;
    
    const insertOrder = db.prepare("INSERT INTO orders (user_id, customer_name, customer_email, mobile_number, address, total_amount) VALUES (?, ?, ?, ?, ?, ?)");
    const insertOrderItem = db.prepare("INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)");

    const transaction = db.transaction(() => {
      const result = insertOrder.run(user_id || null, customer_name, customer_email, mobile_number || null, address, total_amount);
      const orderId = result.lastInsertRowid;
      
      for (const item of items) {
        insertOrderItem.run(orderId, item.id, item.quantity, item.price);
      }
      return orderId;
    });

    try {
      const orderId = transaction();
      res.status(201).json({ id: orderId, message: "Order placed successfully" });
    } catch (error) {
      console.error("Order error:", error);
      res.status(500).json({ error: "Failed to place order" });
    }
  });

  app.get("/api/user/orders", authenticate, (req: any, res) => {
    const orders = db.prepare(`
      SELECT o.*, 
             (SELECT json_group_array(
                json_object(
                  'id', oi.id,
                  'name', p.name,
                  'quantity', oi.quantity,
                  'price', oi.price
                )
              )
              FROM order_items oi
              JOIN products p ON oi.product_id = p.id
              WHERE oi.order_id = o.id
             ) as items
      FROM orders o
      WHERE o.user_id = ?
      ORDER BY o.created_at DESC
    `).all(req.user.id);
    
    const formattedOrders = orders.map((o: any) => ({
      ...o,
      items: JSON.parse(o.items)
    }));
    
    res.json(formattedOrders);
  });

  app.get("/api/admin/orders", authenticate, isAdmin, (req, res) => {
    const orders = db.prepare(`
      SELECT o.*, 
             (SELECT json_group_array(
                json_object(
                  'id', oi.id,
                  'name', p.name,
                  'quantity', oi.quantity,
                  'price', oi.price
                )
              )
              FROM order_items oi
              JOIN products p ON oi.product_id = p.id
              WHERE oi.order_id = o.id
             ) as items
      FROM orders o
      ORDER BY o.created_at DESC
    `).all();
    
    const formattedOrders = orders.map((o: any) => ({
      ...o,
      items: JSON.parse(o.items)
    }));
    
    res.json(formattedOrders);
  });

  // Admin Product Management
  app.post("/api/admin/products", authenticate, isAdmin, (req, res) => {
    const { name, description, price, image, category } = req.body;
    try {
      const result = db.prepare("INSERT INTO products (name, description, price, image, category, is_custom) VALUES (?, ?, ?, ?, ?, 1)").run(name, description, price, image, category);
      res.status(201).json({ id: result.lastInsertRowid, name, description, price, image, category, is_custom: 1 });
    } catch (err) {
      res.status(500).json({ error: "Failed to create product" });
    }
  });

  app.put("/api/admin/products/:id", authenticate, isAdmin, (req, res) => {
    const { id } = req.params;
    const { name, description, price, image, category } = req.body;
    try {
      db.prepare("UPDATE products SET name = ?, description = ?, price = ?, image = ?, category = ? WHERE id = ?").run(name, description, price, image, category, id);
      res.json({ id, name, description, price, image, category });
    } catch (err) {
      res.status(500).json({ error: "Failed to update product" });
    }
  });

  app.delete("/api/admin/products/:id", authenticate, isAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: "Invalid product ID" });
    }

    try {
      // Check if product is in any orders
      const orderItem = db.prepare("SELECT id FROM order_items WHERE product_id = ? LIMIT 1").get(id);
      if (orderItem) {
        return res.status(400).json({ 
          error: "Cannot delete product because it has associated orders. Try updating it instead." 
        });
      }

      const result = db.prepare("DELETE FROM products WHERE id = ?").run(id);
      if (result.changes === 0) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.json({ message: "Product deleted" });
    } catch (err) {
      console.error("Delete error:", err);
      res.status(500).json({ error: "Failed to delete product" });
    }
  });

  // Upload Route
  app.post("/api/admin/upload", authenticate, isAdmin, upload.single("image"), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }
    const imageUrl = `/uploads/${req.file.filename}`;
    res.json({ imageUrl });
  });

  // Order Status Management
  app.patch("/api/admin/orders/:id/status", authenticate, isAdmin, (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    try {
      db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, id);
      
      // Fetch the order to get the user_id for targeted broadcast
      const order = db.prepare("SELECT user_id FROM orders WHERE id = ?").get(id) as { user_id: number | null };
      
      // Broadcast to all connected clients
      broadcast({
        type: "ORDER_STATUS_UPDATE",
        orderId: Number(id),
        status,
        userId: order?.user_id
      });

      res.json({ message: "Order status updated" });
    } catch (err) {
      res.status(500).json({ error: "Failed to update order status" });
    }
  });

  app.delete("/api/admin/orders/:id", authenticate, isAdmin, (req, res) => {
    const { id } = req.params;
    try {
      const transaction = db.transaction(() => {
        db.prepare("DELETE FROM order_items WHERE order_id = ?").run(id);
        db.prepare("DELETE FROM orders WHERE id = ?").run(id);
      });
      transaction();
      res.json({ message: "Order deleted" });
    } catch (err) {
      res.status(500).json({ error: "Failed to delete order" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });

  const clients = new Set<WebSocket>();

  wss.on("connection", (ws) => {
    clients.add(ws);
    ws.on("close", () => clients.delete(ws));
  });

  function broadcast(data: any) {
    const message = JSON.stringify(data);
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
