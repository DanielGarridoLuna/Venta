'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import { useCartStore } from '@/store/cartStore';
import { CashPaymentModal } from '@/components/CashPaymentModal';
import { TicketModal } from '@/components/TicketModal';
import { ClienteQRScanner } from '@/components/ClienteQRScanner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Sucursal, Empleado, Producto, Venta, DetalleVenta, CartItem, Cliente, Monedero } from '@/types';
import { Loader2, Trash2, Plus, Minus, CreditCard, DollarSign, X, LogOut, Eye, EyeOff, AlertCircle, QrCode, User, Wallet } from 'lucide-react';

interface ProductoConStock extends Producto {
  stock: number;
}

interface InventarioItem {
  producto_id: string;
  stock: number;
}

interface UltimaVenta {
  id: string;
  total: number;
  metodo_pago: 'efectivo' | 'tarjeta' | 'monedero';
  efectivo_recibido?: number | null;
  cambio?: number | null;
  created_at: string;
  items: CartItem[];
}

export default function HomePage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [empleadoAutenticado, setEmpleadoAutenticado] = useState<Empleado | null>(null);
  const [sucursal, setSucursal] = useState<Sucursal | null>(null);
  const [showCashModal, setShowCashModal] = useState(false);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [showClienteScanner, setShowClienteScanner] = useState(false);
  const [clienteData, setClienteData] = useState<Cliente | null>(null);
  const [monederoData, setMonederoData] = useState<Monedero | null>(null);
  const [metodoPagoSeleccionado, setMetodoPagoSeleccionado] = useState<'efectivo' | 'tarjeta' | 'monedero' | null>(null);
  const [ultimaVenta, setUltimaVenta] = useState<UltimaVenta | null>(null);
  
  const { items, clienteId, setClienteId, addItem, updateQuantity, removeItem, clearCart, getTotal } = useCartStore();
  const queryClient = useQueryClient();

  // Verificar sesión existente al cargar
  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        await fetchEmpleadoData(session.user.id);
      }
    };
    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        await fetchEmpleadoData(session.user.id);
      } else {
        setEmpleadoAutenticado(null);
        setSucursal(null);
        clearCart();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Cargar datos del cliente cuando cambia clienteId
  useEffect(() => {
    if (clienteId) {
      fetchClienteData(clienteId);
    } else {
      setClienteData(null);
      setMonederoData(null);
    }
  }, [clienteId]);

  const fetchEmpleadoData = async (authUserId: string) => {
    const { data: empleado, error } = await supabase
      .from('empleados')
      .select('*')
      .eq('auth_user_id', authUserId)
      .eq('activo', true)
      .single();

    if (error || !empleado) {
      console.error('Error fetching empleado:', error);
      await supabase.auth.signOut();
      return;
    }

    setEmpleadoAutenticado(empleado as Empleado);

    if (empleado.sucursal_id) {
      const { data: sucursalData } = await supabase
        .from('sucursales')
        .select('*')
        .eq('id', empleado.sucursal_id)
        .single();
      
      if (sucursalData) {
        setSucursal(sucursalData as Sucursal);
      }
    }
  };

  const fetchClienteData = async (id: string) => {
    const { data: cliente, error: clienteError } = await supabase
      .from('clientes')
      .select('*')
      .eq('id', id)
      .single();

    if (!clienteError && cliente) {
      setClienteData(cliente as Cliente);
      
      const { data: monedero, error: monederoError } = await supabase
        .from('monederos')
        .select('*')
        .eq('cliente_id', id)
        .single();
      
      if (!monederoError && monedero) {
        setMonederoData(monedero as Monedero);
      }
    }
  };

  // Fetch productos con stock
  const { data: productos, isLoading: loadingProductos, error: productosError, refetch: refetchProductos } = useQuery({
    queryKey: ['productos', sucursal?.id],
    queryFn: async () => {
      if (!sucursal?.id) return [];
      
      const { data: productosData, error: productosError } = await supabase
        .from('productos')
        .select('*')
        .eq('activo', true);
      
      if (productosError) throw productosError;
      
      const { data: inventarioData, error: inventarioError } = await supabase
        .from('inventario')
        .select('producto_id, stock')
        .eq('sucursal_id', sucursal.id);
      
      if (inventarioError) throw inventarioError;
      
      const stockMap = new Map<string, number>();
      inventarioData?.forEach((inv: InventarioItem) => {
        stockMap.set(inv.producto_id, inv.stock);
      });
      
      const productosConStock = (productosData as Producto[]).map(producto => ({
        ...producto,
        stock: stockMap.get(producto.id) || 0
      }));
      
      return productosConStock as ProductoConStock[];
    },
    enabled: !!sucursal?.id,
  });

  const createVentaMutation = useMutation({
    mutationFn: async (ventaData: Omit<Venta, 'id' | 'created_at'>) => {
      const { data, error } = await supabase
        .from('ventas')
        .insert([ventaData])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
  });

  const createDetallesMutation = useMutation({
    mutationFn: async (detalles: Omit<DetalleVenta, 'id' | 'created_at'>[]) => {
      const { error } = await supabase
        .from('detalle_venta')
        .insert(detalles);
      if (error) throw error;
    },
  });

  const restarStockMutation = useMutation({
    mutationFn: async ({ productoId, sucursalId, cantidad }: { productoId: string; sucursalId: string; cantidad: number }) => {
      const { data, error } = await supabase
        .rpc('restar_stock', {
          p_producto_id: productoId,
          p_sucursal_id: sucursalId,
          p_cantidad: cantidad
        });
      if (error) throw error;
      return data;
    },
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setLoginError('Credenciales incorrectas');
        return;
      }

      if (data.user) {
        await fetchEmpleadoData(data.user.id);
      }
    } catch (error) {
      setLoginError('Error al iniciar sesión');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setEmpleadoAutenticado(null);
    setSucursal(null);
    clearCart();
    setEmail('');
    setPassword('');
  };

  const handleAddToCart = (producto: ProductoConStock) => {
    if (producto.stock <= 0) {
      alert('Producto sin stock disponible');
      return;
    }
    
    const existingItem = items.find(item => item.producto.id === producto.id);
    const currentQuantity = existingItem?.cantidad || 0;
    
    if (currentQuantity + 1 > producto.stock) {
      alert(`Solo hay ${producto.stock} unidades disponibles`);
      return;
    }
    
    addItem(producto);
  };

  const handleUpdateQuantity = (productoId: string, nuevaCantidad: number, stock: number) => {
    if (nuevaCantidad > stock) {
      alert(`Solo hay ${stock} unidades disponibles`);
      return;
    }
    updateQuantity(productoId, nuevaCantidad);
  };

  const handleSeleccionarCliente = (cliente: Cliente) => {
    setClienteId(cliente.id);
    setShowClienteScanner(false);
  };

  const handleRemoverCliente = () => {
    setClienteId(null);
  };

  const handleVenta = async (metodo: 'efectivo' | 'tarjeta' | 'monedero', efectivoRecibido?: number) => {
    if (!sucursal || !empleadoAutenticado || items.length === 0) return;

    // Verificar stock antes de vender
    for (const item of items) {
      const producto = productos?.find(p => p.id === item.producto.id);
      if (!producto || producto.stock < item.cantidad) {
        alert(`Stock insuficiente para ${item.producto.nombre}. Disponible: ${producto?.stock || 0}`);
        return;
      }
    }

    const total = getTotal();

    // Validar saldo si es pago con monedero
    if (metodo === 'monedero') {
      if (!clienteId) {
        alert('Debe asociar un cliente para pagar con monedero');
        return;
      }
      if (!monederoData || monederoData.saldo_actual < total) {
        alert(`Saldo insuficiente. Saldo actual: $${monederoData?.saldo_actual?.toFixed(2) || 0}`);
        return;
      }
    }
    
    const ventaData: Omit<Venta, 'id' | 'created_at'> = {
      sucursal_id: sucursal.id,
      empleado_id: empleadoAutenticado.id,
      cliente_id: clienteId || null,
      total,
      metodo_pago: metodo,
      efectivo_recibido: efectivoRecibido || null,
      cambio: efectivoRecibido ? efectivoRecibido - total : null,
      estado: 'completada',
    };

    try {
      const venta = await createVentaMutation.mutateAsync(ventaData);
      
      const detallesData: Omit<DetalleVenta, 'id' | 'created_at'>[] = items.map(item => ({
        venta_id: venta.id!,
        producto_id: item.producto.id,
        cantidad: item.cantidad,
        precio_unitario: item.producto.precio,
        subtotal: item.subtotal,
      }));
      
      await createDetallesMutation.mutateAsync(detallesData);
      
      // Restar stock
      for (const item of items) {
        await restarStockMutation.mutateAsync({
          productoId: item.producto.id,
          sucursalId: sucursal.id,
          cantidad: item.cantidad
        });
      }
      
      // Guardar copia de los items antes de limpiar
      const itemsVendidos = [...items];
      
      setUltimaVenta({
        id: venta.id,
        total,
        metodo_pago: metodo,
        efectivo_recibido: efectivoRecibido,
        cambio: efectivoRecibido ? efectivoRecibido - total : null,
        created_at: venta.created_at || new Date().toISOString(),
        items: itemsVendidos
      });
      
      clearCart();
      setShowTicketModal(true);
      refetchProductos();
      
    } catch (error) {
      console.error('Error al procesar la venta:', error);
      alert('Error al procesar la venta');
    }
  };

  const getCategoriaColor = (categoria: string) => {
    const colors: Record<string, string> = {
      agua: 'bg-blue-500 hover:bg-blue-600',
      leche: 'bg-gray-100 hover:bg-gray-200 text-gray-900',
      especial: 'bg-yellow-500 hover:bg-yellow-600',
      agua_fresca: 'bg-green-500 hover:bg-green-600',
    };
    return colors[categoria] || 'bg-gray-500';
  };

  const getCategoriaNombre = (categoria: string) => {
    const nombres: Record<string, string> = {
      agua: 'Agua',
      leche: 'Leche',
      especial: 'Especiales',
      agua_fresca: 'Bebidas',
    };
    return nombres[categoria] || categoria;
  };

  // Pantalla de login
  if (!empleadoAutenticado) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <Card className="w-full max-w-md p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold">FRANKY</h1>
            <p className="text-gray-600 mt-2">Punto de Venta</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-sm font-medium">Email</label>
              <Input
                type="email"
                placeholder="empleado@paleteria.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Contraseña (PIN)</label>
              <div className="relative mt-1">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="****"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <p className="text-red-500 text-sm text-center">{loginError}</p>
            )}

            <Button type="submit" className="w-full h-12 text-lg" disabled={isLoggingIn}>
              {isLoggingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Ingresar'}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  if (loadingProductos) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (productosError) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Card className="p-8">
          <p className="text-red-600">Error cargando productos: {productosError.message}</p>
        </Card>
      </div>
    );
  }

  const productosPorCategoria = productos?.reduce((acc, producto) => {
    if (!acc[producto.categoria]) {
      acc[producto.categoria] = [];
    }
    acc[producto.categoria].push(producto);
    return acc;
  }, {} as Record<string, ProductoConStock[]>);

  const categorias = ['agua', 'leche', 'especial', 'agua_fresca'];

  return (
    <div className="h-screen overflow-hidden bg-gray-100">
      {/* Barra superior */}
      <div className="bg-white border-b px-4 py-2 flex justify-between items-center">
        <div>
          <span className="text-sm text-gray-600">Sucursal:</span>
          <span className="font-semibold ml-2">{sucursal?.nombre || 'Sin asignar'}</span>
        </div>
        
        {/* Cliente asociado */}
        <div className="flex items-center gap-4">
          {clienteData ? (
            <div className="flex items-center gap-2 bg-green-50 px-3 py-1 rounded-full">
              <User className="w-4 h-4 text-green-600" />
              <span className="text-sm font-medium">{clienteData.nombre}</span>
              {monederoData && (
                <span className="text-xs text-green-600 ml-1">
                  Saldo: ${monederoData.saldo_actual.toFixed(2)}
                </span>
              )}
              <Button variant="ghost" size="sm" onClick={handleRemoverCliente} className="h-6 w-6 p-0">
                <X className="w-3 h-3" />
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setShowClienteScanner(true)}>
              <QrCode className="w-4 h-4 mr-1" />
              Asociar Cliente
            </Button>
          )}
          
          <span className="text-sm text-gray-600">Empleado:</span>
          <span className="font-semibold">{empleadoAutenticado.nombre}</span>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-1" />
            Salir
          </Button>
        </div>
      </div>

      <div className="flex h-[calc(100vh-57px)]">
        {/* Columna Izquierda - Productos */}
        <div className="w-2/5 p-4 overflow-hidden">
          <Card className="h-full overflow-hidden">
            <Tabs defaultValue="agua" className="h-full flex flex-col">
              <TabsList className="grid grid-cols-4 mx-4 mt-4">
                {categorias.map((cat) => (
                  <TabsTrigger key={cat} value={cat}>
                    {getCategoriaNombre(cat)}
                  </TabsTrigger>
                ))}
              </TabsList>
              
              {categorias.map((cat) => (
                <TabsContent key={cat} value={cat} className="flex-1 overflow-hidden">
                  <ScrollArea className="h-full px-4">
                    <div className="grid grid-cols-2 gap-3 pb-4">
                      {productosPorCategoria?.[cat]?.map((producto) => (
                        <Button
                          key={producto.id}
                          className={`h-24 text-lg font-bold ${getCategoriaColor(producto.categoria)} relative`}
                          onClick={() => handleAddToCart(producto)}
                          disabled={producto.stock === 0}
                        >
                          <div className="flex flex-col">
                            <span>{producto.nombre}</span>
                            <span className="text-sm">${producto.precio}</span>
                            <span className={`text-xs mt-1 ${producto.stock < 5 ? 'text-red-200' : 'text-white/70'}`}>
                              Stock: {producto.stock}
                            </span>
                          </div>
                          {producto.stock === 0 && (
                            <div className="absolute inset-0 bg-black/50 rounded-md flex items-center justify-center">
                              <span className="text-white font-bold">AGOTADO</span>
                            </div>
                          )}
                          {producto.stock > 0 && producto.stock < 5 && (
                            <div className="absolute top-1 right-1">
                              <AlertCircle className="w-4 h-4 text-yellow-300" />
                            </div>
                          )}
                        </Button>
                      ))}
                    </div>
                  </ScrollArea>
                </TabsContent>
              ))}
            </Tabs>
          </Card>
        </div>

        {/* Columna Centro - Carrito */}
        <div className="w-[35%] p-4 overflow-hidden">
          <Card className="h-full flex flex-col">
            <div className="p-4 border-b">
              <h2 className="text-2xl font-bold">Carrito de Compra</h2>
            </div>
            
            <ScrollArea className="flex-1">
              <div className="p-4 space-y-3">
                {items.length === 0 ? (
                  <p className="text-center text-gray-500">No hay productos en el carrito</p>
                ) : (
                  items.map((item) => {
                    const producto = productos?.find(p => p.id === item.producto.id);
                    return (
                      <div key={item.producto.id} className="p-3 bg-white border rounded-lg">
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-semibold">{item.producto.nombre}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeItem(item.producto.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleUpdateQuantity(item.producto.id, item.cantidad - 1, producto?.stock || 0)}
                            >
                              <Minus className="w-3 h-3" />
                            </Button>
                            <span className="w-12 text-center font-medium">{item.cantidad}</span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleUpdateQuantity(item.producto.id, item.cantidad + 1, producto?.stock || 0)}
                              disabled={producto?.stock === item.cantidad}
                            >
                              <Plus className="w-3 h-3" />
                            </Button>
                          </div>
                          <div className="text-right">
                            <div className="text-sm text-gray-600">
                              ${item.producto.precio} c/u
                            </div>
                            <div className="font-semibold">
                              ${item.subtotal.toFixed(2)}
                            </div>
                          </div>
                        </div>
                        {producto && producto.stock < item.cantidad + 1 && (
                          <p className="text-xs text-red-500 mt-1">Stock disponible: {producto.stock}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </Card>
        </div>

        {/* Columna Derecha - Acciones */}
        <div className="w-[25%] p-4">
          <Card className="h-full flex flex-col p-4">
            <div className="text-center mb-6">
              <p className="text-sm text-gray-600">Total a pagar</p>
              <p className="text-5xl font-bold">${getTotal().toFixed(2)}</p>
            </div>
            
            <div className="flex-1 space-y-3">
              <Button
                className="w-full h-20 text-xl bg-green-600 hover:bg-green-700"
                onClick={() => setShowCashModal(true)}
                disabled={items.length === 0}
              >
                <DollarSign className="w-6 h-6 mr-2" />
                Cobrar Efectivo
              </Button>
              
              <Button
                className="w-full h-20 text-xl bg-blue-600 hover:bg-blue-700"
                onClick={() => handleVenta('tarjeta')}
                disabled={items.length === 0}
              >
                <CreditCard className="w-6 h-6 mr-2" />
                Cobrar Tarjeta
              </Button>

              <Button
                className="w-full h-20 text-xl bg-purple-600 hover:bg-purple-700"
                onClick={() => handleVenta('monedero')}
                disabled={items.length === 0 || !clienteData}
              >
                <Wallet className="w-6 h-6 mr-2" />
                Cobrar Monedero
                {clienteData && monederoData && (
                  <span className="text-xs ml-1">(${monederoData.saldo_actual.toFixed(2)})</span>
                )}
              </Button>
              
              <Button
                variant="destructive"
                className="w-full h-16 text-lg"
                onClick={clearCart}
                disabled={items.length === 0}
              >
                <X className="w-5 h-5 mr-2" />
                Cancelar Venta
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Modales */}
      <CashPaymentModal
        isOpen={showCashModal}
        onClose={() => setShowCashModal(false)}
        total={getTotal()}
        onConfirm={(efectivoRecibido) => handleVenta('efectivo', efectivoRecibido)}
      />

      <ClienteQRScanner
        isOpen={showClienteScanner}
        onClose={() => setShowClienteScanner(false)}
        onClienteSeleccionado={handleSeleccionarCliente}
      />

      {ultimaVenta && (
        <TicketModal
          isOpen={showTicketModal}
          onClose={() => {
            setShowTicketModal(false);
            setUltimaVenta(null);
          }}
          venta={ultimaVenta}
          items={ultimaVenta.items}
          sucursal={sucursal}
          empleado={empleadoAutenticado}
        />
      )}
    </div>
  );
}