import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const CartContext = createContext(null);
const STORAGE_KEY = "lab14.cart";

function readCart() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function toCartItem(product, quantity) {
  const stock = Number(product.stock ?? 0);
  return {
    id: product.id,
    name: product.name,
    price: Number(product.price),
    image_url: product.image_url || null,
    stock,
    quantity: Math.min(quantity, stock),
  };
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);

  // The provider is the single owner of the cart; localStorage only mirrors it
  // so the state survives reloads and is shared by every screen.
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota/private-mode errors; the in-memory cart keeps working.
    }
  }, [items]);

  const addItem = useCallback((product, quantity = 1) => {
    setItems((current) => {
      const stock = Number(product.stock ?? 0);
      if (stock <= 0) return current;

      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) =>
          item.id === product.id
            ? {
                ...item,
                stock,
                quantity: Math.min(item.quantity + quantity, stock),
              }
            : item,
        );
      }

      return [...current, toCartItem(product, quantity)];
    });
  }, []);

  const updateQuantity = useCallback((id, quantity) => {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        const max = item.stock > 0 ? item.stock : 1;
        return {
          ...item,
          quantity: Math.min(Math.max(1, Number(quantity) || 1), max),
        };
      }),
    );
  }, []);

  const removeItem = useCallback((id) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const count = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );
  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items],
  );

  const value = useMemo(
    () => ({
      items,
      count,
      total,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items, count, total, addItem, updateQuantity, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
}
