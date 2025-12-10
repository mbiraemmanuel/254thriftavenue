"use client";

import {useRef, useEffect} from "react";
import {normalizeBarcode, validateBarcode} from "@/lib/scanner";

interface ScanInputProps {
  onScan: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export default function ScanInput({onScan, placeholder = "", className = ""}: ScanInputProps) {
  const ref = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const value = (e.target as HTMLInputElement).value.trim();
      if (value) {
        const normalized = normalizeBarcode(value);
        if (validateBarcode(normalized)) {
          onScan(normalized);
          (e.target as HTMLInputElement).value = "";
        }
      }
    }
  };

  return (
    <input
      ref={ref}
      type="text"
      placeholder={placeholder}
      className={`opacity-0 absolute -z-10 ${className}`}
      onBlur={(e) => e.target.focus()}
      onKeyDown={handleKeyDown}
      autoFocus
    />
  );
}

