// store/cartStore.ts
import { create } from 'zustand';
import { CartItem, Producto } from '@/types';

interface CartStore {
  items: CartItem[];
  clienteId: string | null;
  addItem: (producto: Producto) => void;
  removeItem: (productoId: string) => void;
  updateQuantity: (productoId: string, cantidad: number) => void;
  clearCart: () => void;
  setClienteId: (clienteId: string | null) => void;
  getTotal: () => number;
}

export const useCartStore = create<CartStore>((set, get) => ({
  items: [],
  clienteId: null,
  
  addItem: (producto: Producto) => {
    const { items } = get();
    const existingItem = items.find(item => item.producto.id === producto.id);
    
    if (existingItem) {
      const newCantidad = existingItem.cantidad + 1;
      set({
        items: items.map(item =>
          item.producto.id === producto.id
            ? { ...item, cantidad: newCantidad, subtotal: newCantidad * item.producto.precio }
            : item
        )
      });
    } else {
      set({
        items: [...items, { producto, cantidad: 1, subtotal: producto.precio }]
      });
    }
  },
  
  removeItem: (productoId: string) => {
    set({ items: get().items.filter(item => item.producto.id !== productoId) });
  },
  
  updateQuantity: (productoId: string, cantidad: number) => {
    if (cantidad <= 0) {
      get().removeItem(productoId);
      return;
    }
    
    set({
      items: get().items.map(item =>
        item.producto.id === productoId
          ? { ...item, cantidad, subtotal: cantidad * item.producto.precio }
          : item
      )
    });
  },
  
  clearCart: () => set({ items: [], clienteId: null }),
  
  setClienteId: (clienteId: string | null) => set({ clienteId }),
  
  getTotal: () => {
    return get().items.reduce((total, item) => total + item.subtotal, 0);
  }
}));