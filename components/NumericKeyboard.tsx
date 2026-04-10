// components/NumericKeyboard.tsx
import { Button } from '@/components/ui/button';

interface NumericKeyboardProps {
  onNumberPress: (value: string) => void;
  onClear: () => void;
}

export function NumericKeyboard({ onNumberPress, onClear }: NumericKeyboardProps) {
  const buttons = [
    '7', '8', '9',
    '4', '5', '6',
    '1', '2', '3',
    '00', '0', 'C'
  ];

  return (
    <div className="grid grid-cols-3 gap-2 mt-4">
      {buttons.map((btn) => (
        <Button
          key={btn}
          size="lg"
          variant={btn === 'C' ? 'destructive' : 'outline'}
          className="h-16 text-2xl font-bold"
          onClick={() => {
            if (btn === 'C') {
              onClear();
            } else {
              onNumberPress(btn);
            }
          }}
        >
          {btn}
        </Button>
      ))}
    </div>
  );
}