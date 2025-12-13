import React, { useState, useEffect, useRef } from 'react';
import { TextField, Box, Typography } from '@mui/material';

interface ScanInputProps {
  onScan: (barcode: string) => void;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
}

/**
 * ScanInput component for barcode scanning
 * 
 * Handles keyboard-wedge barcode scanners that act as keyboards.
 * Scanners typically send the barcode followed by Enter key.
 * 
 * Usage:
 * <ScanInput 
 *   onScan={(barcode) => handleScan(barcode)}
 *   disabled={false}
 *   placeholder="Scan barcode..."
 * />
 */
const ScanInput: React.FC<ScanInputProps> = ({
  onScan,
  disabled = false,
  placeholder = 'Scan barcode...',
  autoFocus = true,
}) => {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const scanTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (autoFocus && !disabled && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus, disabled]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Clear any existing timeout
    if (scanTimeoutRef.current) {
      clearTimeout(scanTimeoutRef.current);
    }

    // If Enter key is pressed, process the scan
    if (e.key === 'Enter' && value.trim()) {
      e.preventDefault();
      const barcode = value.trim();
      setValue('');
      onScan(barcode);
      
      // Refocus after a short delay to be ready for next scan
      setTimeout(() => {
        if (inputRef.current && !disabled) {
          inputRef.current.focus();
        }
      }, 100);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setValue(newValue);

    // Clear existing timeout
    if (scanTimeoutRef.current) {
      clearTimeout(scanTimeoutRef.current);
    }

    // Some scanners don't send Enter, so we detect rapid input completion
    // If no input for 100ms after last character, assume scan is complete
    scanTimeoutRef.current = setTimeout(() => {
      if (newValue.trim() && newValue.length > 3) {
        // Only auto-submit if it looks like a barcode (more than 3 chars)
        const barcode = newValue.trim();
        setValue('');
        onScan(barcode);
        
        setTimeout(() => {
          if (inputRef.current && !disabled) {
            inputRef.current.focus();
          }
        }, 100);
      }
    }, 100);
  };

  useEffect(() => {
    return () => {
      if (scanTimeoutRef.current) {
        clearTimeout(scanTimeoutRef.current);
      }
    };
  }, []);

  return (
    <Box>
      <TextField
        inputRef={inputRef}
        fullWidth
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete="off"
        sx={{
          '& .MuiOutlinedInput-root': {
            fontSize: '1.2rem',
            padding: '12px',
          },
        }}
      />
      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
        Scan barcode or type and press Enter
      </Typography>
    </Box>
  );
};

export default ScanInput;

