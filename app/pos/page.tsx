// app/pos/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import { useCartStore } from '@/store/cartStore';
import { CashPaymentModal } from '@/components/CashPaymentModal';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Sucursal, Empleado, Producto, Venta, DetalleVenta } from '@/types';
import { Loader2, Trash2, Plus, Minus, CreditCard, DollarSign, X } from 'lucide-react';

export default function POSPage() {
  const [sucursalId, setSucursalId] = useState<string>('');
  const [empleadoId, setEmpleadoId] = useState<string>('');
  const [showCashModal, setShowCashModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [metodoPago, setMetodoPago] = useState<'efectivo' | 'tarjeta'>('efectivo');
  
  const { items, addItem, updateQuantity, removeItem, clearCart, getTotal } = useCartStore();
  const queryClient = useQueryClient();

  // Fetch sucursales activas
  const { data: sucursales, isLoading: loadingSucursales } = useQuery({
    queryKey: ['sucursales'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sucursales')
        .select('*')
        .eq('activo', true);
      if (error) throw error;
      return data as Sucursal[];
    },
  });

  // Fetch empleados activos
  const { data: empleados, isLoading: loadingEmpleados } = useQuery({
    queryKey: ['empleados'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('empleados')
        .select('*')
        .eq('activo', true);
      if (error) throw error;
      return data as Empleado[];
    },
  });

  // Fetch productos activos
  const { data: productos, isLoading: loadingProductos } = useQuery({
    queryKey: ['productos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('productos')
        .select('*')
        .eq('activo', true);
      if (error) throw error;
      return data as Producto[];
    },
    enabled: !!sucursalId && !!empleadoId,
  });

  // Mutation para crear venta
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

  // Mutation para crear detalles de venta
  const createDetallesMutation = useMutation({
    mutationFn: async (detalles: Omit<DetalleVenta, 'id' | 'created_at'>[]) => {
      const { error } = await supabase
        .from('detalle_venta')
        .insert(detalles);
      if (error) throw error;
    },
  });

  const handleVenta = async (metodo: 'efectivo' | 'tarjeta', efectivoRecibido?: number) => {
    if (!sucursalId || !empleadoId || items.length === 0) return;

    const total = getTotal();
    
    const ventaData: Omit<Venta, 'id' | 'created_at'> = {
      sucursal_id: sucursalId,
      empleado_id: empleadoId,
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
      
      // Limpiar carrito
      clearCart();
      
      // Mostrar confirmación
      setShowConfirmModal(true);
      
      // Opcional: Imprimir ticket
      setTimeout(() => {
        window.print();
      }, 500);
      
    } catch (error) {
      console.error('Error al procesar la venta:', error);
      alert('Error al procesar la venta');
    }
  };

  const getCategoriaColor = (categoria: string) => {
    const colors = {
      agua: 'bg-blue-500 hover:bg-blue-600',
      leche: 'bg-gray-100 hover:bg-gray-200 text-gray-900',
      especial: 'bg-yellow-500 hover:bg-yellow-600',
      agua_fresca: 'bg-green-500 hover:bg-green-600',
    };
    return colors[categoria as keyof typeof colors] || 'bg-gray-500';
  };

  const getCategoriaNombre = (categoria: string) => {
    const nombres = {
      agua: 'Agua',
      leche: 'Leche',
      especial: 'Especiales',
      agua_fresca: 'Bebidas',
    };
    return nombres[categoria as keyof typeof nombres] || categoria;
  };

  // Agrupar productos por categoría
  const productosPorCategoria = productos?.reduce((acc, producto) => {
    if (!acc[producto.categoria]) {
      acc[producto.categoria] = [];
    }
    acc[producto.categoria].push(producto);
    return acc;
  }, {} as Record<string, Producto[]>);

  const categorias = ['agua', 'leche', 'especial', 'agua_fresca'];

  if (loadingSucursales || loadingEmpleados) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!sucursalId || !empleadoId) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4 p-8">
        <Card className="w-full max-w-md p-8 space-y-6">
          <h1 className="text-3xl font-bold text-center">Punto de Venta</h1>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Seleccionar Sucursal</label>
              <Select value={sucursalId} onValueChange={setSucursalId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccione una sucursal" />
                </SelectTrigger>
                <SelectContent>
                  {sucursales?.map((sucursal) => (
                    <SelectItem key={sucursal.id} value={sucursal.id}>
                      {sucursal.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="text-sm font-medium">Seleccionar Empleado</label>
              <Select value={empleadoId} onValueChange={setEmpleadoId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccione un empleado" />
                </SelectTrigger>
                <SelectContent>
                  {empleados?.map((empleado) => (
                    <SelectItem key={empleado.id} value={empleado.id}>
                      {empleado.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-gray-100">
      <div className="flex h-full">
        {/* Columna Izquierda - 40%: Productos */}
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
                          className={`h-24 text-lg font-bold ${getCategoriaColor(producto.categoria)}`}
                          onClick={() => addItem(producto)}
                        >
                          <div className="flex flex-col">
                            <span>{producto.nombre}</span>
                            <span className="text-sm">${producto.precio}</span>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </ScrollArea>
                </TabsContent>
              ))}
            </Tabs>
          </Card>
        </div>

        {/* Columna Centro - 35%: Carrito */}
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
                  items.map((item) => (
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
                            onClick={() => updateQuantity(item.producto.id, item.cantidad - 1)}
                          >
                            <Minus className="w-3 h-3" />
                          </Button>
                          <span className="w-12 text-center font-medium">{item.cantidad}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateQuantity(item.producto.id, item.cantidad + 1)}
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
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </Card>
        </div>

        {/* Columna Derecha - 25%: Acciones */}
        <div className="w-[25%] p-4">
          <Card className="h-full flex flex-col p-4">
            <div className="text-center mb-6">
              <p className="text-sm text-gray-600">Total a pagar</p>
              <p className="text-5xl font-bold">${getTotal().toFixed(2)}</p>
            </div>
            
            <div className="flex-1 space-y-3">
              <Button
                className="w-full h-20 text-xl bg-green-600 hover:bg-green-700"
                onClick={() => {
                  setMetodoPago('efectivo');
                  setShowCashModal(true);
                }}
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

      {/* Modal de pago en efectivo */}
      <CashPaymentModal
        isOpen={showCashModal}
        onClose={() => setShowCashModal(false)}
        total={getTotal()}
        onConfirm={(efectivoRecibido) => handleVenta('efectivo', efectivoRecibido)}
      />

      {/* Modal de confirmación */}
      {showConfirmModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
          <Card className="max-w-md p-6 text-center">
            <h2 className="text-2xl font-bold text-green-600 mb-4">
              ¡Venta Exitosa!
            </h2>
            <p className="mb-4">La venta se ha registrado correctamente.</p>
            <Button onClick={() => setShowConfirmModal(false)}>
              Continuar
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}