// components/ClienteQRScanner.tsx
'use client';

import { useState, useRef, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase/client';
import { Cliente } from '@/types';
import { Loader2, QrCode, User, X } from 'lucide-react';

interface ClienteQRScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onClienteSeleccionado: (cliente: Cliente) => void;
}

// Declaración de tipos para html5-qrcode
interface Html5QrcodeScannerConfig {
  fps: number;
  qrbox: { width: number; height: number };
}

interface Html5QrcodeInstance {
  start: (
    facingMode: { facingMode: string },
    config: Html5QrcodeScannerConfig,
    onSuccess: (decodedText: string) => void,
    onError: (errorMessage: string) => void
  ) => Promise<void>;
  stop: () => Promise<void>;
  clear: () => void;
}

interface Html5QrcodeConstructor {
  new (elementId: string): Html5QrcodeInstance;
}

declare global {
  interface Window {
    Html5Qrcode: Html5QrcodeConstructor;
  }
}

export function ClienteQRScanner({ isOpen, onClose, onClienteSeleccionado }: ClienteQRScannerProps) {
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busquedaManual, setBusquedaManual] = useState('');
  const [clienteEncontrado, setClienteEncontrado] = useState<Cliente | null>(null);
  const scannerRef = useRef<Html5QrcodeInstance | null>(null);
  const videoRef = useRef<HTMLDivElement>(null);

  // Limpiar scanner al cerrar
  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, []);

  const iniciarScanner = async () => {
    setError('');
    setScanning(true);
    
    // Cargar la librería dinámicamente si no está disponible
    if (typeof window !== 'undefined' && !window.Html5Qrcode) {
      const html5QrCodeModule = await import('html5-qrcode');
      window.Html5Qrcode = html5QrCodeModule.Html5Qrcode as unknown as Html5QrcodeConstructor;
    }

    if (videoRef.current && !scannerRef.current) {
      const Html5Qrcode = window.Html5Qrcode;
      scannerRef.current = new Html5Qrcode("qr-reader");
      
      try {
        await scannerRef.current.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText: string) => {
            procesarQR(decodedText);
          },
          (errorMessage: string) => {
            // Ignorar errores de escaneo continuo
            console.log("Escaneando...");
          }
        );
      } catch (err) {
        setError('Error al acceder a la cámara');
        setScanning(false);
      }
    }
  };

  const detenerScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
        scannerRef.current = null;
      } catch (err) {
        console.error("Error deteniendo scanner:", err);
      }
    }
    setScanning(false);
  };

  const procesarQR = async (qrData: string) => {
    await detenerScanner();
    setLoading(true);
    setError('');

    try {
      // El QR contiene el cliente_id (UUID)
      const clienteId = qrData.trim();
      
      const { data: cliente, error: queryError } = await supabase
        .from('clientes')
        .select('*')
        .eq('id', clienteId)
        .eq('activo', true)
        .single();

      if (queryError || !cliente) {
        setError('Cliente no encontrado');
        setClienteEncontrado(null);
      } else {
        setClienteEncontrado(cliente as Cliente);
      }
    } catch (err) {
      setError('Error al procesar el código QR');
      setClienteEncontrado(null);
    } finally {
      setLoading(false);
    }
  };

  const buscarClienteManual = async () => {
    if (!busquedaManual.trim()) {
      setError('Ingrese teléfono o email del cliente');
      return;
    }

    setLoading(true);
    setError('');

    const { data: cliente, error: queryError } = await supabase
      .from('clientes')
      .select('*')
      .or(`telefono.eq.${busquedaManual},email.eq.${busquedaManual}`)
      .eq('activo', true)
      .single();

    if (queryError || !cliente) {
      setError('Cliente no encontrado');
      setClienteEncontrado(null);
    } else {
      setClienteEncontrado(cliente as Cliente);
    }
    setLoading(false);
  };

  const handleSeleccionar = () => {
    if (clienteEncontrado) {
      onClienteSeleccionado(clienteEncontrado);
      handleCerrar();
    }
  };

  const handleCerrar = () => {
    detenerScanner();
    setClienteEncontrado(null);
    setBusquedaManual('');
    setError('');
    setScanning(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleCerrar}>
      <DialogContent className="max-w-md bg-white">
        <DialogHeader>
          <DialogTitle>Asociar Cliente</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Escáner QR */}
          {!clienteEncontrado && (
            <div>
              <div className="flex justify-center mb-4">
                {!scanning ? (
                  <Button onClick={iniciarScanner} className="w-full h-16 text-lg">
                    <QrCode className="w-6 h-6 mr-2" />
                    Escanear QR
                  </Button>
                ) : (
                  <div className="w-full">
                    <div id="qr-reader" ref={videoRef} className="w-full"></div>
                    <Button variant="outline" onClick={detenerScanner} className="w-full mt-2">
                      Cancelar escaneo
                    </Button>
                  </div>
                )}
              </div>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-gray-500">O buscar manualmente</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Input
                  placeholder="Teléfono o Email"
                  value={busquedaManual}
                  onChange={(e) => setBusquedaManual(e.target.value)}
                  className="flex-1"
                />
                <Button onClick={buscarClienteManual} disabled={loading}>
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Buscar'}
                </Button>
              </div>
            </div>
          )}

          {/* Cliente encontrado */}
          {clienteEncontrado && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <User className="w-8 h-8 text-green-600" />
                  <div>
                    <p className="font-semibold">{clienteEncontrado.nombre}</p>
                    <p className="text-sm text-gray-600">{clienteEncontrado.telefono}</p>
                    {clienteEncontrado.email && (
                      <p className="text-xs text-gray-500">{clienteEncontrado.email}</p>
                    )}
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setClienteEncontrado(null)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {error && <p className="text-red-500 text-sm text-center">{error}</p>}

          <div className="flex gap-2">
            <Button variant="outline" onClick={handleCerrar} className="flex-1">
              Cancelar
            </Button>
            <Button onClick={handleSeleccionar} disabled={!clienteEncontrado} className="flex-1">
              Asociar Cliente
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}