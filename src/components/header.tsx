
'use client';

import Link from 'next/link'
import { Button } from "./ui/button";
import { LogOut, Trash2, RefreshCw, Shield, DollarSign } from 'lucide-react';
import { signOut } from 'next-auth/react';

interface HeaderProps {
  onClear: () => void;
  onRefresh: () => void;
}

export function Header({ onClear, onRefresh }: HeaderProps) {
  return (
    <header className="w-full flex justify-between items-center mb-6">
      <h1 className="text-4xl font-bold tracking-tighter">csv-analyzer</h1>
      <div className="flex items-center space-x-2">
        <Button asChild variant="outline" size="icon" aria-label="Pricing">
            <Link href="/pricing">
                <DollarSign className="h-4 w-4" />
            </Link>
        </Button>
       
        <Button variant="outline" size="icon" onClick={onRefresh} aria-label="Refresh page">
          <RefreshCw className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={onClear} aria-label="Clear files">
          <Trash2 className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={() => signOut()} aria-label="Sign out">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
