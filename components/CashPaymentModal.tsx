// components/CashPaymentModal.tsx
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { NumericKeyboard } from './NumericKeyboard';
import { Input } from '@/components/ui/input';

interface CashPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  total: number;
  onConfirm: (efectivoRecibido: number) => void;
}

export function CashPaymentModal({ isOpen, onClose, total, onConfirm }: CashPaymentModalProps) {
  const [efectivoRecibido, setEfectivoRecibido] = useState('');
  const cambio = parseFloat(efectivoRecibido) - total;

  const handleNumberPress = (value: string) => {
    setEfectivoRecibido(prev => prev + value);
  };

  const handleClear = () => {
    setEfectivoRecibido('');
  };

  const handleConfirm = () => {
    const monto = parseFloat(efectivoRecibido);
    if (monto >= total) {
      onConfirm(monto);
      setEfectivoRecibido('');
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md bg-white">
        <DialogHeader>
          <DialogTitle className="text-2xl">Pago en Efectivo</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium">Total a pagar</label>
            <Input
              value={`$${total.toFixed(2)}`}
              disabled
              className="text-2xl font-bold"
            />
          </div>
          
          <div>
            <label className="text-sm font-medium">Efectivo recibido</label>
            <Input
              value={efectivoRecibido ? `$${efectivoRecibido}` : ''}
              placeholder="$0.00"
              className="text-2xl font-bold"
              readOnly
            />
          </div>
          
          {efectivoRecibido && parseFloat(efectivoRecibido) >= total && (
            <div className="p-4 bg-green-100 rounded-lg">
              <p className="text-sm font-medium">Cambio a devolver</p>
              <p className="text-3xl font-bold text-green-600">${cambio.toFixed(2)}</p>
            </div>
          )}
          
          {efectivoRecibido && parseFloat(efectivoRecibido) < total && (
            <div className="p-4 bg-red-100 rounded-lg">
              <p className="text-sm text-red-600">El monto es insuficiente</p>
              <p className="text-sm">Faltan: ${(total - parseFloat(efectivoRecibido)).toFixed(2)}</p>
            </div>
          )}
          
          <NumericKeyboard
            onNumberPress={handleNumberPress}
            onClear={handleClear}
          />
          
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancelar
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={!efectivoRecibido || parseFloat(efectivoRecibido) < total}
              className="flex-1"
            >
              Confirmar Pago
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}