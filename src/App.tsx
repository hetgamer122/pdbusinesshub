import React, { useState, useEffect, createContext, useContext } from "react";
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, Navigate } from "react-router-dom";
import { ShoppingCart, Package, User, Trash2, CheckCircle, ChevronRight, LayoutDashboard, Search, Filter, LogIn, UserPlus, LogOut, History, Edit, Plus, Upload, Check, Menu, X, Settings as SettingsIcon } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// --- Firebase ---
import { auth, db, storage } from "./firebase";
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  updateProfile
} from "firebase/auth";
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  serverTimestamp,
  getDocFromServer,
  Timestamp
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function formatDate(date: any) {
  if (!date) return "N/A";
  if (date instanceof Timestamp) {
    return date.toDate().toLocaleDateString();
  }
  if (date.seconds) {
    return new Date(date.seconds * 1000).toLocaleDateString();
  }
  return new Date(date).toLocaleDateString();
}

// --- Types ---
interface Product {
  id: string | number;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
}

interface CartItem extends Product {
  quantity: number;
}

interface Order {
  id: string | number;
  user_id: string | number | null;
  customer_name: string;
  customer_email: string;
  mobile_number: string;
  address: string;
  total_amount: number;
  status: string;
  created_at: any;
  items: {
    id: string | number;
    name: string;
    quantity: number;
    price: number;
  }[];
}

interface UserData {
  id: string | number;
  name: string;
  email: string;
  role: string;
}

interface Settings {
  logo: string;
  co_founders: string[];
  owners: string[];
}

// --- Firebase Error Handling ---
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: any[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Components ---

const Navbar = ({ cartCount, user, onLogout, settings }: { cartCount: number; user: UserData | null; onLogout: () => void; settings: Settings | null }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    onLogout();
    setIsMenuOpen(false);
  };

  const logoSrc = settings?.logo || "/logo.png";

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-black/5 px-6 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <Link to="/" className="text-2xl font-bold tracking-tighter flex items-center gap-2 z-50">
          <div className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center overflow-hidden">
            <img 
              src={logoSrc} 
              alt="PD" 
              className="w-full h-full object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.parentElement!.innerHTML = `
                  <div class="w-8 h-8 md:w-10 md:h-10 bg-[#001F3F] rounded-xl flex items-center justify-center border-2 border-[#D4AF37]">
                    <span class="text-[#D4AF37] font-black text-sm md:text-lg">PD</span>
                  </div>
                `;
              }}
              referrerPolicy="no-referrer"
            />
          </div>
          <span className="hidden sm:inline">PD Business Hub</span>
          <span className="sm:hidden">PD Hub</span>
        </Link>
        
        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-6">
          <Link to="/" className="text-sm font-medium hover:text-black/60 transition-colors">Shop</Link>
          
          {user?.role === "admin" && (
            <Link to="/admin" className="text-sm font-medium hover:text-black/60 transition-colors flex items-center gap-1">
              <LayoutDashboard size={16} />
              Admin
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-4">
              <Link to="/orders" className="text-sm font-medium hover:text-black/60 transition-colors flex items-center gap-1">
                <History size={16} />
                My Orders
              </Link>
              <div className="flex items-center gap-2 bg-black/5 px-3 py-1.5 rounded-full border border-black/5">
                <User size={14} className="text-black/40" />
                <span className="text-xs font-bold">{user.name}</span>
                <button onClick={onLogout} className="ml-2 text-black/40 hover:text-red-500 transition-colors">
                  <LogOut size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <Link to="/login" className="text-sm font-medium hover:text-black/60 transition-colors flex items-center gap-1">
                <LogIn size={16} />
                Login
              </Link>
            </div>
          )}

          <Link to="/cart" className="relative p-2 hover:bg-black/5 rounded-full transition-colors">
            <ShoppingCart size={20} />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-black text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                {cartCount}
              </span>
            )}
          </Link>
        </div>

        {/* Mobile Nav Toggle */}
        <div className="flex md:hidden items-center gap-4">
          <Link to="/cart" className="relative p-2 hover:bg-black/5 rounded-full transition-colors">
            <ShoppingCart size={20} />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-black text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                {cartCount}
              </span>
            )}
          </Link>
          <button 
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="p-2 hover:bg-black/5 rounded-full transition-colors z-50"
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-0 left-0 w-full h-screen bg-white z-40 pt-24 px-6 md:hidden"
          >
            <div className="flex flex-col gap-8">
              <Link 
                to="/" 
                onClick={() => setIsMenuOpen(false)}
                className="text-3xl font-bold tracking-tighter"
              >
                Shop
              </Link>
              
              {user?.role === "admin" && (
                <Link 
                  to="/admin" 
                  onClick={() => setIsMenuOpen(false)}
                  className="text-3xl font-bold tracking-tighter flex items-center gap-3"
                >
                  <LayoutDashboard size={28} />
                  Admin Dashboard
                </Link>
              )}

              {user ? (
                <>
                  <Link 
                    to="/orders" 
                    onClick={() => setIsMenuOpen(false)}
                    className="text-3xl font-bold tracking-tighter flex items-center gap-3"
                  >
                    <History size={28} />
                    My Orders
                  </Link>
                  <div className="pt-8 border-t border-black/5">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-12 h-12 bg-black/5 rounded-full flex items-center justify-center">
                        <User size={24} className="text-black/40" />
                      </div>
                      <div>
                        <div className="text-sm text-black/40 font-bold uppercase tracking-wider">Logged in as</div>
                        <div className="text-xl font-bold">{user.name}</div>
                      </div>
                    </div>
                    <button 
                      onClick={handleLogout}
                      className="w-full bg-red-50 text-red-600 py-4 rounded-2xl font-bold flex items-center justify-center gap-2"
                    >
                      <LogOut size={20} />
                      Logout
                    </button>
                  </div>
                </>
              ) : (
                  <Link 
                    to="/login" 
                    onClick={() => setIsMenuOpen(false)}
                    className="w-full bg-black text-white py-4 rounded-2xl font-bold text-center"
                  >
                    Login to Account
                  </Link>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
  );
};

const ProductCard = ({ product, onAddToCart }: { product: Product; onAddToCart: (p: Product) => void; key?: React.Key }) => {
  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="group bg-white rounded-2xl border border-black/5 overflow-hidden hover:shadow-xl transition-all duration-300"
    >
      <div className="aspect-square overflow-hidden relative">
        <img 
          src={product.image} 
          alt={product.name} 
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          referrerPolicy="no-referrer"
        />
        <div className="absolute top-3 left-3">
          <span className="bg-white/90 backdrop-blur-sm text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md border border-black/5">
            {product.category}
          </span>
        </div>
      </div>
      <div className="p-5">
        <h3 className="font-semibold text-lg leading-tight mb-1">{product.name}</h3>
        <p className="text-sm text-black/50 line-clamp-2 mb-4">{product.description}</p>
        <div className="flex items-center justify-between">
          <span className="text-xl font-bold">₹{product.price.toLocaleString('en-IN')}</span>
          <button 
            onClick={() => onAddToCart(product)}
            className="bg-black text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-black/80 active:scale-95 transition-all"
          >
            Add to Cart
          </button>
        </div>
      </div>
    </motion.div>
  );
};

// --- Pages ---

const HomePage = ({ onAddToCart }: { onAddToCart: (p: Product) => void }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const q = collection(db, "products");
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const productsData = snapshot.docs.map(doc => ({
        id: doc.id as any,
        ...doc.data()
      })) as Product[];
      setProducts(productsData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "products");
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    p.category.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 border-4 border-black border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 md:py-12">
      <header className="mb-12">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mb-4">Discover Quality.</h1>
        <p className="text-base md:text-lg text-black/50 max-w-2xl mb-8">
          Curated collection of premium essentials designed for modern living.
        </p>
        
        <div className="relative max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-black/30" size={18} />
          <input 
            type="text" 
            placeholder="Search products..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-black/5 border-none rounded-2xl py-4 pl-12 pr-6 focus:ring-2 focus:ring-black/10 outline-none transition-all"
          />
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredProducts.map(product => (
          <ProductCard key={product.id} product={product} onAddToCart={onAddToCart} />
        ))}
      </div>
    </div>
  );
};

const LoginPage = ({ onLogin }: { onLogin: (user: UserData, token: string) => void }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
      
      let userData: UserData;
      if (userDoc.exists()) {
        userData = userDoc.data() as UserData;
      } else {
        userData = {
          id: firebaseUser.uid as any,
          name: firebaseUser.displayName || "User",
          email: firebaseUser.email || "",
          role: "user"
        };
      }
      
      const token = await firebaseUser.getIdToken();
      onLogin(userData, token);
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-6 py-24">
      <div className="bg-white p-8 rounded-3xl border border-black/5 shadow-xl">
        <h2 className="text-3xl font-bold tracking-tighter mb-2">Welcome Back</h2>
        <p className="text-black/40 mb-8">Enter your credentials to access your account.</p>
        
        {error && <div className="bg-red-50 text-red-500 p-3 rounded-xl text-sm mb-6 border border-red-100">{error}</div>}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Email</label>
            <input 
              required
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
              placeholder="admin346@gmail.com"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Password</label>
            <input 
              required
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
              placeholder="••••••••"
            />
          </div>
          <button 
            disabled={loading}
            className="w-full bg-black text-white py-4 rounded-2xl font-bold hover:bg-black/80 disabled:opacity-50 transition-all mt-4"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
        
        <p className="text-center text-sm text-black/40 mt-8">
          Don't have an account? <Link to="/register" className="text-black font-bold hover:underline">Register</Link>
        </p>
      </div>
    </div>
  );
};

const RegisterPage = ({ onLogin }: { onLogin: (user: UserData, token: string) => void }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      
      await updateProfile(firebaseUser, { displayName: name });
      
      const userData: UserData = {
        id: firebaseUser.uid as any,
        name,
        email,
        role: "user"
      };
      
      await setDoc(doc(db, "users", firebaseUser.uid), userData);
      
      const token = await firebaseUser.getIdToken();
      onLogin(userData, token);
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-6 py-24">
      <div className="bg-white p-8 rounded-3xl border border-black/5 shadow-xl">
        <h2 className="text-3xl font-bold tracking-tighter mb-2">Create Account</h2>
        <p className="text-black/40 mb-8">Join PD Business Hub today and start shopping.</p>
        
        {error && <div className="bg-red-50 text-red-500 p-3 rounded-xl text-sm mb-6 border border-red-100">{error}</div>}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Full Name</label>
            <input 
              required
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
              placeholder="John Doe"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Email</label>
            <input 
              required
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
              placeholder="john@example.com"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Password</label>
            <input 
              required
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
              placeholder="••••••••"
            />
          </div>
          <button 
            disabled={loading}
            className="w-full bg-black text-white py-4 rounded-2xl font-bold hover:bg-black/80 disabled:opacity-50 transition-all mt-4"
          >
            {loading ? "Creating account..." : "Register"}
          </button>
        </form>
        
        <p className="text-center text-sm text-black/40 mt-8">
          Already have an account? <Link to="/login" className="text-black font-bold hover:underline">Login</Link>
        </p>
      </div>
    </div>
  );
};

const CartPage = ({ cart, setCart, user }: { cart: CartItem[]; setCart: (c: CartItem[]) => void; user: UserData | null }) => {
  const navigate = useNavigate();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);
  const [formData, setFormData] = useState({ name: user?.name || "", email: user?.email || "", mobile_number: "", address: "" });

  useEffect(() => {
    if (user) {
      setFormData(prev => ({ ...prev, name: user.name, email: user.email }));
    }
  }, [user]);

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const updateQuantity = (id: string | number, delta: number) => {
    setCart(cart.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const removeItem = (id: string | number) => {
    setCart(cart.filter(item => item.id !== id));
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCheckingOut(true);

    try {
      const orderData = {
        customer_name: formData.name,
        customer_email: formData.email,
        mobile_number: formData.mobile_number,
        address: formData.address,
        total_amount: total,
        user_id: user?.id || null,
        status: "pending",
        created_at: serverTimestamp(),
        items: cart.map(item => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          price: item.price
        }))
      };

      await addDoc(collection(db, "orders"), orderData);
      setCheckoutSuccess(true);
      setCart([]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "orders");
    } finally {
      setIsCheckingOut(false);
    }
  };

  if (checkoutSuccess) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <motion.div 
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6"
        >
          <CheckCircle size={40} />
        </motion.div>
        <h2 className="text-3xl font-bold mb-2">Order Confirmed!</h2>
        <p className="text-black/50 mb-8">Thank you for your purchase. Your order has been placed successfully.</p>
        <button 
          onClick={() => navigate("/")}
          className="bg-black text-white px-8 py-3 rounded-2xl font-semibold hover:bg-black/80 transition-all"
        >
          Continue Shopping
        </button>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <div className="w-20 h-20 bg-black/5 text-black/20 rounded-full flex items-center justify-center mx-auto mb-6">
          <ShoppingCart size={40} />
        </div>
        <h2 className="text-2xl font-bold mb-2">Your cart is empty</h2>
        <p className="text-black/50 mb-8">Looks like you haven't added anything to your cart yet.</p>
        <Link 
          to="/"
          className="inline-flex items-center gap-2 bg-black text-white px-8 py-3 rounded-2xl font-semibold hover:bg-black/80 transition-all"
        >
          Start Shopping <ChevronRight size={18} />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <h1 className="text-4xl font-bold tracking-tighter mb-12">Your Cart</h1>
      
      {!user && (
        <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl mb-8 flex items-center justify-between">
          <p className="text-sm text-amber-800">Login to save your orders to your account.</p>
          <Link to="/login" className="text-sm font-bold text-amber-900 hover:underline">Login Now</Link>
        </div>
      )}
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2 space-y-6">
          {cart.map(item => (
            <motion.div 
              layout
              key={item.id}
              className="flex flex-col sm:flex-row gap-4 sm:gap-6 bg-white p-4 rounded-2xl border border-black/5"
            >
              <div className="w-full sm:w-24 h-48 sm:h-24 rounded-xl overflow-hidden flex-shrink-0">
                <img src={item.image} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
              <div className="flex-grow">
                <div className="flex justify-between mb-1">
                  <h3 className="font-semibold">{item.name}</h3>
                  <button onClick={() => removeItem(item.id)} className="text-black/30 hover:text-red-500 transition-colors">
                    <Trash2 size={18} />
                  </button>
                </div>
                <p className="text-sm text-black/50 mb-4">₹{item.price.toLocaleString('en-IN')}</p>
                <div className="flex items-center gap-4">
                  <div className="flex items-center border border-black/10 rounded-lg overflow-hidden">
                    <button 
                      onClick={() => updateQuantity(item.id, -1)}
                      className="px-3 py-1 hover:bg-black/5 transition-colors"
                    >-</button>
                    <span className="px-3 py-1 text-sm font-medium border-x border-black/10">{item.quantity}</span>
                    <button 
                      onClick={() => updateQuantity(item.id, 1)}
                      className="px-3 py-1 hover:bg-black/5 transition-colors"
                    >+</button>
                  </div>
                  <span className="text-sm font-bold">₹{(item.price * item.quantity).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="bg-black/5 p-8 rounded-3xl h-fit">
          <h2 className="text-xl font-bold mb-6">Order Summary</h2>
          <div className="space-y-4 mb-8">
            <div className="flex justify-between text-sm">
              <span className="text-black/50">Subtotal</span>
              <span className="font-medium">₹{total.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-black/50">Shipping</span>
              <span className="font-medium text-emerald-600">Free</span>
            </div>
            <div className="pt-4 border-t border-black/10 flex justify-between">
              <span className="font-bold">Total</span>
              <span className="font-bold text-xl">₹{total.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <form onSubmit={handleCheckout} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Full Name</label>
              <input 
                required
                type="text" 
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-white border border-black/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/5 outline-none transition-all"
                placeholder="John Doe"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Email Address</label>
              <input 
                required
                type="email" 
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full bg-white border border-black/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/5 outline-none transition-all"
                placeholder="john@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Mobile Number</label>
              <input 
                required
                type="tel" 
                value={formData.mobile_number}
                onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                className="w-full bg-white border border-black/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/5 outline-none transition-all"
                placeholder="+1 234 567 890"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Shipping Address</label>
              <textarea 
                required
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full bg-white border border-black/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/5 outline-none transition-all min-h-[100px] resize-none"
                placeholder="123 Business St, Suite 100, City, Country"
              />
            </div>
            <button 
              disabled={isCheckingOut}
              className="w-full bg-black text-white py-4 rounded-2xl font-bold hover:bg-black/80 disabled:opacity-50 transition-all mt-4"
            >
              {isCheckingOut ? "Processing..." : "Complete Purchase"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

const UserOrders = ({ user }: { user: UserData }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "orders"), 
      where("user_id", "==", user.id),
      orderBy("created_at", "desc")
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ordersData = snapshot.docs.map(doc => ({
        id: doc.id as any,
        ...doc.data()
      })) as Order[];
      setOrders(ordersData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "orders");
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 border-4 border-black border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <h1 className="text-4xl font-bold tracking-tighter mb-12">My Orders</h1>
      
      {orders.length === 0 ? (
        <div className="text-center py-24 bg-white rounded-3xl border border-black/5">
          <History className="mx-auto text-black/10 mb-4" size={48} />
          <p className="text-black/40">You haven't placed any orders yet.</p>
          <Link to="/" className="text-black font-bold hover:underline mt-4 inline-block">Start Shopping</Link>
        </div>
      ) : (
        <div className="space-y-8">
          {orders.map(order => (
            <div key={order.id} className="bg-white rounded-3xl border border-black/5 overflow-hidden shadow-sm">
              <div className="bg-black/5 px-4 sm:px-8 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-black/5">
                <div className="flex flex-wrap gap-4 sm:gap-8">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-black/40">Order Placed</span>
                    <span className="text-sm font-medium">{formatDate(order.created_at)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-black/40">Total</span>
                    <span className="text-sm font-medium">₹{order.total_amount.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-black/40">Order #</span>
                    <span className="text-sm font-medium">{order.id.toString().slice(-6).toUpperCase()}</span>
                  </div>
                  {order.mobile_number && (
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-black/40">Mobile</span>
                      <span className="text-sm font-medium">{order.mobile_number}</span>
                    </div>
                  )}
                </div>
                <AnimatePresence mode="wait">
                  <motion.span 
                    key={order.status}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className={cn(
                      "text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md",
                      order.status === 'pending' ? "bg-amber-100 text-amber-700" : 
                      order.status === 'processing' ? "bg-blue-100 text-blue-700" :
                      order.status === 'shipped' ? "bg-indigo-100 text-indigo-700" :
                      "bg-emerald-100 text-emerald-700"
                    )}
                  >
                    {order.status}
                  </motion.span>
                </AnimatePresence>
              </div>
              
              {/* Tracking Timeline */}
              <div className="px-4 sm:px-8 py-6 border-b border-black/5 bg-black/[0.01]">
                <div className="flex justify-between relative">
                  {/* Progress Line */}
                  <div className="absolute top-1/2 left-0 w-full h-0.5 bg-black/5 -translate-y-1/2 z-0" />
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ 
                      width: order.status === 'pending' ? '0%' : 
                             order.status === 'processing' ? '33%' : 
                             order.status === 'shipped' ? '66%' : '100%' 
                    }}
                    className="absolute top-1/2 left-0 h-0.5 bg-black -translate-y-1/2 z-0 transition-all duration-1000"
                  />

                  {['pending', 'processing', 'shipped', 'delivered'].map((step, idx) => {
                    const steps = ['pending', 'processing', 'shipped', 'delivered'];
                    const currentIdx = steps.indexOf(order.status);
                    const isCompleted = idx <= currentIdx;
                    const isCurrent = idx === currentIdx;

                    return (
                      <div key={step} className="relative z-10 flex flex-col items-center">
                        <div className={cn(
                          "w-4 h-4 rounded-full border-2 transition-all duration-500",
                          isCompleted ? "bg-black border-black" : "bg-white border-black/10",
                          isCurrent && "ring-4 ring-black/10"
                        )} />
                        <span className={cn(
                          "text-[9px] font-bold uppercase tracking-wider mt-2 transition-all duration-500",
                          isCompleted ? "text-black" : "text-black/20"
                        )}>
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 sm:p-8">
                <div className="space-y-4">
                  {order.items.map(item => (
                    <div key={item.id} className="flex justify-between items-center">
                      <div className="flex gap-4 items-center">
                        <div className="w-12 h-12 bg-black/5 rounded-lg flex items-center justify-center text-xs font-bold">
                          {item.quantity}x
                        </div>
                        <span className="font-medium">{item.name}</span>
                      </div>
                      <span className="text-black/50">₹{item.price.toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const AdminPanel = ({ user }: { user: UserData }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"orders" | "products" | "settings">("orders");
  const [productSearch, setProductSearch] = useState("");
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [productForm, setProductForm] = useState({
    name: "",
    description: "",
    price: 0,
    image: "",
    category: ""
  });
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const ordersQ = query(collection(db, "orders"), orderBy("created_at", "desc"));
    const productsQ = collection(db, "products");
    const settingsQ = doc(db, "settings", "global");

    const unsubOrders = onSnapshot(ordersQ, (snapshot) => {
      setOrders(snapshot.docs.map(doc => ({ id: doc.id as any, ...doc.data() })) as Order[]);
    }, (error) => handleFirestoreError(error, OperationType.LIST, "orders"));

    const unsubProducts = onSnapshot(productsQ, (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id as any, ...doc.data() })) as Product[]);
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, "products"));

    const unsubSettings = onSnapshot(settingsQ, (doc) => {
      if (doc.exists()) setSettings(doc.data() as Settings);
    }, (error) => handleFirestoreError(error, OperationType.GET, "settings/global"));

    return () => {
      unsubOrders();
      unsubProducts();
      unsubSettings();
    };
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: "product" | "logo") => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const storageRef = ref(storage, `uploads/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      
      if (target === "product") {
        setProductForm(prev => ({ ...prev, image: url }));
      } else {
        handleUpdateSetting("logo", url);
      }
    } catch (err) {
      console.error("Upload failed:", err);
      alert("Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingProduct) {
        await updateDoc(doc(db, "products", editingProduct.id.toString()), productForm);
      } else {
        await addDoc(collection(db, "products"), { ...productForm, is_custom: false });
      }
      setIsModalOpen(false);
      setEditingProduct(null);
      setProductForm({ name: "", description: "", price: 0, image: "", category: "" });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, "products");
    }
  };

  const handleUpdateOrderStatus = async (id: number | string, status: string) => {
    try {
      await updateDoc(doc(db, "orders", id.toString()), { status });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, "orders");
    }
  };

  const handleDeleteOrder = async (id: number | string) => {
    try {
      await deleteDoc(doc(db, "orders", id.toString()));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, "orders");
    }
  };

  const handleUpdateSetting = async (key: string, value: any) => {
    if (!settings) return;
    try {
      const newSettings = { ...settings, [key]: value };
      await setDoc(doc(db, "settings", "global"), newSettings);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, "settings/global");
    }
  };

  const handleDeleteProduct = async (id: number | string) => {
    try {
      await deleteDoc(doc(db, "products", id.toString()));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, "products");
    }
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      description: product.description,
      price: product.price,
      image: product.image,
      category: product.category
    });
    setIsModalOpen(true);
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 border-4 border-black border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tighter">Admin Dashboard</h1>
          <p className="text-sm md:text-base text-black/50">Manage your store's inventory and orders.</p>
        </div>
        <div className="flex gap-3 md:gap-4 overflow-x-auto pb-2 md:pb-0">
          <div className="bg-black/5 px-4 md:px-6 py-3 md:py-4 rounded-2xl flex-shrink-0">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-black/40">Total Orders</span>
            <span className="text-xl md:text-2xl font-bold">{orders.length}</span>
          </div>
          <div className="bg-black/5 px-4 md:px-6 py-3 md:py-4 rounded-2xl flex-shrink-0">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-black/40">Revenue</span>
            <span className="text-xl md:text-2xl font-bold">₹{orders.reduce((sum, o) => sum + o.total_amount, 0).toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      <div className="flex gap-4 mb-8 border-b border-black/5 overflow-x-auto">
        <button 
          onClick={() => setActiveTab("orders")}
          className={cn(
            "pb-4 px-4 text-sm font-bold uppercase tracking-wider transition-all relative",
            activeTab === "orders" ? "text-black" : "text-black/30 hover:text-black/60"
          )}
        >
          Orders
          {activeTab === "orders" && <motion.div layoutId="tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-black" />}
        </button>
        <button 
          onClick={() => setActiveTab("products")}
          className={cn(
            "pb-4 px-4 text-sm font-bold uppercase tracking-wider transition-all relative",
            activeTab === "products" ? "text-black" : "text-black/30 hover:text-black/60"
          )}
        >
          Products
          {activeTab === "products" && <motion.div layoutId="tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-black" />}
        </button>
        <button 
          onClick={() => setActiveTab("settings")}
          className={cn(
            "pb-4 px-4 text-sm font-bold uppercase tracking-wider transition-all relative",
            activeTab === "settings" ? "text-black" : "text-black/30 hover:text-black/60"
          )}
        >
          Settings
          {activeTab === "settings" && <motion.div layoutId="tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-black" />}
        </button>
      </div>

      {activeTab === "orders" ? (
        <div className="bg-white rounded-3xl border border-black/5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-black/5 border-b border-black/5">
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40">Order ID</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40">Customer</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40">Items</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40">Total</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40">Status</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40">Date</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {orders.map(order => (
                  <tr key={order.id} className="hover:bg-black/[0.02] transition-colors">
                    <td className="px-6 py-4 font-mono text-sm">#{order.id.toString().slice(-6).toUpperCase()}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold">{order.customer_name}</div>
                      <div className="text-xs text-black/40">{order.customer_email}</div>
                      {order.mobile_number && <div className="text-xs text-black/40">{order.mobile_number}</div>}
                      <div className="text-[10px] text-black/30 mt-1 italic max-w-[200px] truncate" title={order.address}>
                        {order.address}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="whitespace-nowrap">
                            {item.quantity}x {item.name}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-bold">₹{order.total_amount.toLocaleString('en-IN')}</td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md",
                        order.status === 'pending' ? "bg-amber-100 text-amber-700" : 
                        order.status === 'processing' ? "bg-blue-100 text-blue-700" :
                        order.status === 'shipped' ? "bg-indigo-100 text-indigo-700" :
                        order.status === 'cancelled' ? "bg-red-100 text-red-700" :
                        "bg-emerald-100 text-emerald-700"
                      )}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-black/40">
                      {formatDate(order.created_at)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <select 
                          value={order.status}
                          onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                          className="text-xs font-bold uppercase tracking-wider bg-black/5 border-none rounded-lg px-2 py-1 outline-none focus:ring-1 focus:ring-black/10 transition-all"
                        >
                          <option value="pending">Pending</option>
                          <option value="processing">Processing</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                        <button 
                          onClick={() => handleDeleteOrder(order.id)}
                          className="p-2 hover:bg-black/5 rounded-lg text-black/40 hover:text-red-500 transition-all"
                          title="Delete Order"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {orders.length === 0 && (
            <div className="p-12 text-center text-black/30 italic">
              No orders found yet.
            </div>
          )}
        </div>
      ) : activeTab === "products" ? (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between gap-4">
            <div className="relative flex-grow max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-black/30" size={18} />
              <input 
                type="text" 
                placeholder="Search products by name..." 
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                className="w-full bg-black/5 border-none rounded-2xl py-3 pl-12 pr-6 focus:ring-2 focus:ring-black/10 outline-none transition-all"
              />
            </div>
            <button 
              onClick={() => {
                setEditingProduct(null);
                setProductForm({ name: "", description: "", price: 0, image: "", category: "" });
                setIsModalOpen(true);
              }}
              className="bg-black text-white px-6 py-3 rounded-2xl font-bold hover:bg-black/80 transition-all flex items-center gap-2"
            >
              <Plus size={18} />
              Add New Product
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-black/5 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-black/5 border-b border-black/5">
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40">Product</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40">Category</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40">Price</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-black/40 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {products
                    .filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase()))
                    .map(product => (
                      <tr key={product.id} className="hover:bg-black/[0.02] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <img src={product.image} alt={product.name} className="w-10 h-10 rounded-lg object-cover" referrerPolicy="no-referrer" />
                          <div>
                            <div className="font-semibold">{product.name}</div>
                            <div className="text-xs text-black/40 truncate max-w-xs">{product.description}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-black/5">
                          {product.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-bold">₹{product.price.toLocaleString('en-IN')}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button 
                            onClick={() => openEditModal(product)}
                            className="p-2 hover:bg-black/5 rounded-lg text-black/40 hover:text-black transition-all"
                          >
                            <Edit size={16} />
                          </button>
                          <button 
                            onClick={() => handleDeleteProduct(product.id)}
                            className="p-2 hover:bg-black/5 rounded-lg text-black/40 hover:text-red-500 transition-all"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8 max-w-4xl">
          <div className="bg-white rounded-3xl border border-black/5 p-8">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
              <SettingsIcon size={20} />
              Store Configuration
            </h3>
            
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-2 ml-1">Store Logo</label>
                <div className="flex gap-4 items-center">
                  <div className="flex-grow flex gap-2">
                    <input 
                      type="text" 
                      value={settings?.logo || ""}
                      onChange={(e) => handleUpdateSetting("logo", e.target.value)}
                      className="flex-grow bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
                      placeholder="Logo URL or upload"
                    />
                    <label className="cursor-pointer bg-black/5 hover:bg-black/10 p-3 rounded-xl transition-all flex items-center gap-2 text-sm font-bold">
                      <Upload size={18} />
                      <input 
                        type="file" 
                        className="hidden" 
                        accept="image/*"
                        onChange={(e) => handleFileUpload(e, "logo")}
                        disabled={isUploading}
                      />
                    </label>
                  </div>
                  {settings?.logo && (
                    <div className="w-12 h-12 bg-black/5 rounded-xl flex items-center justify-center overflow-hidden border border-black/5">
                      <img src={settings.logo} alt="Logo Preview" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <label className="text-xs font-bold uppercase tracking-wider text-black/40 ml-1">Co-Founders</label>
                    <button 
                      onClick={() => {
                        const name = prompt("Enter co-founder name:");
                        if (name) {
                          const current = settings?.co_founders || [];
                          handleUpdateSetting("co_founders", [...current, name]);
                        }
                      }}
                      className="text-[10px] font-bold uppercase bg-black text-white px-2 py-1 rounded-md hover:bg-black/80 transition-all"
                    >
                      Add
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(settings?.co_founders || []).map((name, i) => (
                      <div key={i} className="flex items-center justify-between bg-black/5 p-3 rounded-xl">
                        <span className="text-sm font-medium">{name}</span>
                        <button 
                          onClick={() => {
                            const current = settings?.co_founders || [];
                            handleUpdateSetting("co_founders", current.filter((_, idx) => idx !== i));
                          }}
                          className="text-black/20 hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    {(settings?.co_founders || []).length === 0 && <div className="text-xs text-black/30 italic p-2">No co-founders added.</div>}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-4">
                    <label className="text-xs font-bold uppercase tracking-wider text-black/40 ml-1">Owners</label>
                    <button 
                      onClick={() => {
                        const name = prompt("Enter owner name:");
                        if (name) {
                          const current = settings?.owners || [];
                          handleUpdateSetting("owners", [...current, name]);
                        }
                      }}
                      className="text-[10px] font-bold uppercase bg-black text-white px-2 py-1 rounded-md hover:bg-black/80 transition-all"
                    >
                      Add
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(settings?.owners || []).map((name, i) => (
                      <div key={i} className="flex items-center justify-between bg-black/5 p-3 rounded-xl">
                        <span className="text-sm font-medium">{name}</span>
                        <button 
                          onClick={() => {
                            const current = settings?.owners || [];
                            handleUpdateSetting("owners", current.filter((_, idx) => idx !== i));
                          }}
                          className="text-black/20 hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    {(settings?.owners || []).length === 0 && <div className="text-xs text-black/30 italic p-2">No owners added.</div>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Product Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8">
                <h2 className="text-2xl font-bold tracking-tighter mb-2">
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </h2>
                <p className="text-black/40 mb-8">Fill in the details below to update your inventory.</p>

                <form onSubmit={handleSaveProduct} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Product Name</label>
                      <input 
                        required
                        type="text" 
                        value={productForm.name}
                        onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                        className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
                        placeholder="e.g. Premium Headphones"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Category</label>
                      <input 
                        required
                        type="text" 
                        value={productForm.category}
                        onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                        className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
                        placeholder="e.g. Electronics"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Price (₹)</label>
                      <input 
                        required
                        type="number" 
                        step="0.01"
                        value={productForm.price}
                        onChange={(e) => setProductForm({ ...productForm, price: parseFloat(e.target.value) })}
                        className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
                        placeholder="0.00"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Product Image</label>
                      <div className="flex gap-4 items-center">
                        <div className="relative flex-grow">
                          <input 
                            required
                            type="text" 
                            value={productForm.image}
                            onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                            className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all"
                            placeholder="Image URL or upload below"
                          />
                        </div>
                        <label className="cursor-pointer bg-black/5 hover:bg-black/10 p-3 rounded-xl transition-all flex items-center gap-2 text-sm font-bold">
                          <Upload size={18} />
                          {isUploading ? "..." : "Upload"}
                          <input 
                            type="file" 
                            className="hidden" 
                            accept="image/*"
                            onChange={(e) => handleFileUpload(e, "product")}
                            disabled={isUploading}
                          />
                        </label>
                      </div>
                      {productForm.image && (
                        <div className="mt-2 flex items-center gap-2">
                          <img src={productForm.image} className="w-10 h-10 rounded-lg object-cover" referrerPolicy="no-referrer" />
                          <span className="text-[10px] text-black/40 truncate max-w-[200px]">{productForm.image}</span>
                        </div>
                      )}
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-black/40 mb-1 ml-1">Description</label>
                      <textarea 
                        required
                        rows={3}
                        value={productForm.description}
                        onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                        className="w-full bg-black/5 border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-black/10 outline-none transition-all resize-none"
                        placeholder="Describe your product..."
                      />
                    </div>
                  </div>

                  <div className="flex gap-4 pt-4">
                    <button 
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="flex-1 bg-black/5 text-black py-4 rounded-2xl font-bold hover:bg-black/10 transition-all"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      className="flex-1 bg-black text-white py-4 rounded-2xl font-bold hover:bg-black/80 transition-all"
                    >
                      {editingProduct ? "Save Changes" : "Add Product"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Footer = ({ settings }: { settings: Settings | null }) => {
  const logoSrc = settings?.logo || "/logo.png";
  const coFounders = settings?.co_founders || ["Het Sojitra", "Kirtan Pansuriya"];
  const owners = settings?.owners || ["Pal Ghelani", "Dirgh Kalathiya"];

  return (
    <footer className="border-t border-black/5 py-16 px-6 mt-24 bg-white">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">
          <div className="space-y-4">
            <div className="text-xl font-bold tracking-tighter flex items-center gap-2">
              <div className="w-10 h-10 flex items-center justify-center">
                <img 
                  src={logoSrc} 
                  alt="PD" 
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.parentElement!.innerHTML = `
                      <div class="w-8 h-8 bg-[#001F3F] rounded flex items-center justify-center border border-[#D4AF37]">
                        <span class="text-[#D4AF37] font-bold text-xs">PD</span>
                      </div>
                    `;
                  }}
                  referrerPolicy="no-referrer"
                />
              </div>
              PD Business Hub
            </div>
            <p className="text-sm text-black/50 max-w-xs">
              Your premium destination for high-quality electronics, accessories, and home essentials.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-black/30 mb-4">Co-Founders</h4>
              <ul className="space-y-2 text-sm font-medium">
                {coFounders.map((name, i) => <li key={i}>{name}</li>)}
              </ul>
            </div>
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-black/30 mb-4">Owners</h4>
              <ul className="space-y-2 text-sm font-medium">
                {owners.map((name, i) => <li key={i}>{name}</li>)}
              </ul>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="text-[10px] font-bold uppercase tracking-widest text-black/30 mb-4">Quick Links</h4>
            <div className="flex flex-col gap-2 text-sm text-black/60">
              <a href="#" className="hover:text-black transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-black transition-colors">Terms of Service</a>
              <a href="#" className="hover:text-black transition-colors">Contact Us</a>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-black/5 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="text-xs text-black/40">
            © 2026 PD Business Hub Inc. All rights reserved.
          </div>
          <div className="flex gap-6">
          </div>
        </div>
      </div>
    </footer>
  );
};

export default function App() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [user, setUser] = useState<UserData | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [settings, setSettings] = useState<Settings | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  useEffect(() => {
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    };
    testConnection();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data() as UserData;
            setUser({ ...userData, id: firebaseUser.uid as any });
          } else {
            const userData: UserData = {
              id: firebaseUser.uid as any,
              name: firebaseUser.displayName || "User",
              email: firebaseUser.email || "",
              role: "user"
            };
            setUser(userData);
          }
          const idToken = await firebaseUser.getIdToken();
          setToken(idToken);
          localStorage.setItem("token", idToken);
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      } else {
        setUser(null);
        setToken(null);
        localStorage.removeItem("token");
      }
      setIsAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const q = doc(db, "settings", "global");
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (snapshot.exists()) {
        setSettings(snapshot.data() as Settings);
      } else {
        const initialSettings: Settings = {
          logo: "/logo.png",
          co_founders: ["Het Sojitra", "Kirtan Pansuriya"],
          owners: ["Pal Ghelani", "Dirgh Kalathiya"]
        };
        setSettings(initialSettings);
        // Seed settings if they don't exist and user is admin
        if (user?.role === "admin") {
          setDoc(doc(db, "settings", "global"), initialSettings).catch(console.error);
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, "settings/global");
    });

    // Seed initial products if none exist
    const checkProducts = async () => {
      if (user?.role !== "admin") return;
      const productsSnap = await getDocs(collection(db, "products"));
      if (productsSnap.empty) {
        const initialProducts = [
          { name: "Premium Wireless Headphones", description: "High-quality sound with noise cancellation.", price: 24999.00, image: "https://picsum.photos/seed/headphones/400/400", category: "Electronics" },
          { name: "Smart Watch Series 5", description: "Track your fitness and stay connected.", price: 15999.00, image: "https://picsum.photos/seed/watch/400/400", category: "Electronics" },
          { name: "Leather Weekend Bag", description: "Spacious and stylish for your travels.", price: 8999.00, image: "https://picsum.photos/seed/bag/400/400", category: "Accessories" },
          { name: "Minimalist Desk Lamp", description: "Adjustable brightness for your workspace.", price: 3499.00, image: "https://picsum.photos/seed/lamp/400/400", category: "Home" },
          { name: "Organic Cotton T-Shirt", description: "Soft, breathable, and sustainably made.", price: 1299.00, image: "https://picsum.photos/seed/shirt/400/400", category: "Apparel" },
          { name: "Mechanical Keyboard", description: "Tactile feedback for faster typing.", price: 7499.00, image: "https://picsum.photos/seed/keyboard/400/400", category: "Electronics" },
        ];
        for (const p of initialProducts) {
          await addDoc(collection(db, "products"), { ...p, is_custom: false });
        }
      }
    };
    checkProducts();

    return () => unsubscribe();
  }, [user?.role]);

  const handleLogin = (userData: UserData, userToken: string) => {
    setUser(userData);
    setToken(userToken);
    localStorage.setItem("token", userToken);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setToken(null);
      localStorage.removeItem("token");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  if (!isAuthReady) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-4 border-black border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen bg-[#FAFAFA] text-black font-sans">
        <Navbar cartCount={cartCount} user={user} onLogout={handleLogout} settings={settings} />
        <main>
          <Routes>
            <Route path="/" element={<HomePage onAddToCart={addToCart} />} />
            <Route path="/cart" element={<CartPage cart={cart} setCart={setCart} user={user} />} />
            <Route path="/login" element={<LoginPage onLogin={handleLogin} />} />
            <Route path="/register" element={<RegisterPage onLogin={handleLogin} />} />
            
            <Route 
              path="/orders" 
              element={user ? <UserOrders user={user} /> : <Navigate to="/login" />} 
            />
            
            <Route 
              path="/admin" 
              element={user?.role === "admin" ? <AdminPanel user={user} /> : <Navigate to="/login" />} 
            />
          </Routes>
        </main>
        <Footer settings={settings} />
      </div>
    </Router>
  );
}
