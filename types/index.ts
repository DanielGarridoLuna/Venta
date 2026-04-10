// types/index.ts
export type Sucursal = {
  id: string;
  nombre: string;
  direccion: string;
  activo: boolean;
  created_at?: string;
};

export type Producto = {
  id: string;
  nombre: string;
  categoria: 'agua' | 'leche' | 'especial' | 'agua_fresca';
  precio: number;
  activo: boolean;
  created_at?: string;
};

export type Empleado = {
  id: string;
  nombre: string;
  email: string | null;
  pin: string;
  rol: 'cajero' | 'supervisor' | 'admin';
  sucursal_id: string | null;
  activo: boolean;
  created_at?: string;
};

export type Venta = {
  id?: string;
  sucursal_id: string;
  empleado_id: string;
  cliente_id?: string | null;
  total: number;
  metodo_pago: 'efectivo' | 'tarjeta' | 'monedero' | 'mixto';
  efectivo_recibido?: number | null;
  cambio?: number | null;
  estado?: 'completada' | 'cancelada' | 'pendiente';
  notas?: string | null;
  created_at?: string;
};

export type DetalleVenta = {
  id?: string;
  venta_id: string;
  producto_id: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  created_at?: string;
};

export interface CartItem {
  producto: Producto;
  cantidad: number;
  subtotal: number;
}