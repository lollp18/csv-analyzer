import React from 'react';
import { Button } from '@/components/ui/button';
import { RefreshCw, Trash2 } from 'lucide-react';

export function Header({ onClear, onRefresh }: { onClear: () => void; onRefresh: () => void }) {
  return (
    <header className="w-full flex items-center justify-between py-4 bg-surface-muted rounded-md px-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">CSV Analyzer</h1>
        <p className="text-sm text-gray-600">Vergleiche & analysiere CSV-/Excel-Dateien</p>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" onClick={onRefresh} aria-label="Refresh" className="text-primary">
          <RefreshCw className="w-4 h-4" />
        </Button>
        <Button variant="ghost" onClick={onClear} aria-label="Clear files" className="text-red-500">
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </header>
  );
}