import React, { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Upload, AlertTriangle, X } from 'lucide-react';
import { FilePreview } from './file-preview';
import { toast } from 'sonner';

export default function FileDropzone({
  label,
  accept = '.csv,.xlsx,.xls',
  onFileSelected,
  file,
  maxFileSize = 100 * 1024 * 1024, // 100MB default max
}: {
  label: string;
  accept?: string;
  onFileSelected: (file: File | null) => void;
  file?: File | null;
  maxFileSize?: number;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const validateFile = (file: File): string | null => {
    // Check file size
    if (file.size > maxFileSize) {
      return `Datei zu groß (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum ist ${(maxFileSize / 1024 / 1024).toFixed(0)} MB.`;
    }

    // Check file extension
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    const validExts = accept.split(',');
    if (!validExts.includes(ext)) {
      return `Ungültiger Dateityp. Erlaubt sind: ${accept}`;
    }

    return null;
  };

  const handleFile = (file: File | null) => {
    if (!file) {
      onFileSelected(null);
      return;
    }

    const error = validateFile(file);
    if (error) {
      toast.error(error);
      return;
    }

    onFileSelected(file);
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  }, [onFileSelected]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback(() => setIsDragging(false), []);

  return (
    <div>
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-gray-700">{label}</label>
        {file && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onFileSelected(null)}
            className="text-gray-500 h-6 px-2"
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>
      
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={`mt-1 flex items-center justify-center p-4 border-2 border-dashed rounded-md bg-surface-elevated ${
          isDragging ? 'border-primary' : 'border-gray-200'
        } ${file ? 'border-green-200 bg-green-50' : ''}`}
      >
        <input
          type="file"
          accept={accept}
          ref={inputRef}
          onChange={(e) => handleFile(e.target.files?.[0] || null)}
          className="hidden"
        />
        <div className="text-center">
          {!file ? (
            <>
              <p className="text-sm text-gray-500">Ziehe eine Datei hierher oder</p>
              <div className="mt-2">
                <Button 
                  variant="outline" 
                  onClick={() => inputRef.current?.click()} 
                  className="text-primary border-primary"
                >
                  <Upload className="w-4 h-4 mr-2" /> Datei auswählen
                </Button>
              </div>
              <p className="mt-2 text-xs text-gray-400">
                Max. {(maxFileSize / 1024 / 1024).toFixed(0)} MB • {accept}
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-600 flex items-center justify-center">
              <span className="truncate max-w-xs">{file.name}</span>
              <span className="ml-2 text-gray-400">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </span>
            </p>
          )}
        </div>
      </div>

   
    </div>
  );
}