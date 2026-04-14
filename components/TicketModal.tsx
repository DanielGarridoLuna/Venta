'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import { CartItem, Sucursal, Empleado } from '@/types';

interface TicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  venta: {
    id: string;
    total: number;
    metodo_pago: 'efectivo' | 'tarjeta' | 'monedero';
    efectivo_recibido?: number | null;
    cambio?: number | null;
    created_at: string;
  };
  items: CartItem[];
  sucursal: Sucursal | null;
  empleado: Empleado | null;
}

export function TicketModal({ isOpen, onClose, venta, items, sucursal, empleado }: TicketModalProps) {
  const handlePrint = () => {
    const printContent = document.getElementById('ticket-content');
    if (printContent) {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>Ticket de Venta</title>
              <style>
                body {
                  font-family: monospace;
                  font-size: 12px;
                  width: 58mm;
                  margin: 0 auto;
                  padding: 5px;
                  background: white;
                }
                .header, .footer { text-align: center; }
                .divider { border-top: 1px dashed #000; margin: 5px 0; }
                .producto { font-size: 11px; }
                .total { font-weight: bold; }
                @media print {
                  body { margin: 0; padding: 0; }
                  button { display: none; }
                  .no-print { display: none; }
                }
              </style>
            </head>
            <body>
              ${document.getElementById('ticket-content')?.innerHTML}
            </body>
          </html>
        `);
        printWindow.print();
        printWindow.close();
      }
    }
  };

  const formatFecha = (fecha: string) => {
    const d = new Date(fecha);
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  const formatLine = (texto: string, ancho: number = 32) => {
    if (texto.length <= ancho) return texto;
    return texto.substring(0, ancho - 3) + '...';
  };

  const getMetodoPagoTexto = (metodo: 'efectivo' | 'tarjeta' | 'monedero') => {
    switch (metodo) {
      case 'efectivo':
        return 'EFECTIVO';
      case 'tarjeta':
        return 'TARJETA';
      case 'monedero':
        return 'MONEDERO';
      default:
        return 'DESCONOCIDO';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[320px] bg-white">
        <DialogHeader>
          <DialogTitle className="text-center">Ticket de Venta</DialogTitle>
        </DialogHeader>

        {/* Contenedor centrado del ticket */}
        <div className="flex justify-center">
          <div 
            id="ticket-content" 
            className="text-xs"
            style={{ 
              fontFamily: 'monospace', 
              width: '58mm',
              margin: '0 auto'
            }}
          >
            {/* Encabezado */}
            <div className="text-center border-b pb-2 mb-2">
              <div className="text-lg font-bold">FRANKY</div>
              <div className="text-[10px]">RFC: FRA123456789</div>
              <div className="text-[10px]">Av. Juárez #123</div>
              <div className="text-[10px]">Col. Centro, Pachuca, Hgo.</div>
              <div className="text-[10px]">CP 42000</div>
              <div className="text-[10px]">Tel: 771 123 4567</div>
              <div className="text-[10px]">Régimen: RESICO</div>
            </div>

            {/* Ticket info */}
            <div className="mb-2">
              <div className="flex justify-between">
                <span>Ticket:</span>
                <span>{venta.id.slice(0, 8)}</span>
              </div>
              <div className="flex justify-between">
                <span>Fecha:</span>
                <span>{formatFecha(venta.created_at)}</span>
              </div>
              <div className="flex justify-between">
                <span>Sucursal:</span>
                <span>{formatLine(sucursal?.nombre || 'N/A', 20)}</span>
              </div>
              <div className="flex justify-between">
                <span>Cajero:</span>
                <span>{formatLine(empleado?.nombre || 'N/A', 20)}</span>
              </div>
            </div>

            <div className="divider my-1"></div>

            {/* Productos */}
            <div className="mb-2">
              <div className="text-center font-bold mb-1">PRODUCTOS</div>
              {items.map((item, idx) => (
                <div key={idx} className="mb-1">
                  <div className="flex justify-between">
                    <span>{item.cantidad}x</span>
                    <span className="flex-1 ml-2">{formatLine(item.producto.nombre, 18)}</span>
                    <span>${item.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="text-right text-[10px] text-gray-500">
                    ${item.producto.precio.toFixed(2)} c/u
                  </div>
                </div>
              ))}
            </div>

            <div className="divider my-1"></div>

            {/* Totales */}
            <div className="mb-2">
              <div className="flex justify-between">
                <span>SUBTOTAL:</span>
                <span>${venta.total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-gray-500">
                <span>IVA (0%):</span>
                <span>$0.00</span>
              </div>
              <div className="flex justify-between font-bold text-sm mt-1">
                <span>TOTAL:</span>
                <span>${venta.total.toFixed(2)}</span>
              </div>
            </div>

            <div className="divider my-1"></div>

            {/* Pago */}
            <div className="mb-2">
              <div className="flex justify-between">
                <span>Pago:</span>
                <span>{getMetodoPagoTexto(venta.metodo_pago)}</span>
              </div>
              {venta.metodo_pago === 'efectivo' && venta.efectivo_recibido !== undefined && venta.efectivo_recibido !== null && (
                <>
                  <div className="flex justify-between">
                    <span>Efectivo:</span>
                    <span>${venta.efectivo_recibido.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cambio:</span>
                    <span>${(venta.cambio || 0).toFixed(2)}</span>
                  </div>
                </>
              )}
            </div>

            <div className="divider my-1"></div>

            {/* Leyenda */}
            <div className="text-center text-[9px] text-gray-500 mt-2">
              <div>Este comprobante no es un CFDI</div>
              <div>Para facturación solicite su RFC</div>
              <div className="mt-1">¡Gracias por su compra!</div>
              <div>¡Vuelva pronto!</div>
            </div>
          </div>
        </div>

        <div className="flex gap-2 mt-4">
          <Button variant="outline" onClick={onClose} className="flex-1">
            Cerrar
          </Button>
          <Button onClick={handlePrint} className="flex-1">
            <Printer className="w-4 h-4 mr-2" />
            Imprimir
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}