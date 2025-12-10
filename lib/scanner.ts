//Scanner utilities for barcode scanning
//Keyboard wedge scanners act as keyboards, typing the barcode followed by Enter

export interface ScanResult {
  barcode: string;
  timestamp: Date;
}

//Validate barcode format (basic validation)
export function validateBarcode(barcode: string): boolean {
  //Basic validation: non-empty, reasonable length
  if (!barcode || barcode.trim().length === 0) {
    return false;
  }

  //Barcode should be between 3 and 50 characters typically
  if (barcode.length < 3 || barcode.length > 50) {
    return false;
  }

  return true;
}

//Normalize barcode (trim whitespace, uppercase if needed)
export function normalizeBarcode(barcode: string): string {
  return barcode.trim();
}

//Parse bale code format (e.g., NRB01-CSW-000123)
export interface ParsedBaleCode {
  warehouseCode?: string;
  skuCode?: string;
  sequence?: string;
  raw: string;
}

export function parseBaleCode(barcode: string): ParsedBaleCode {
  const normalized = normalizeBarcode(barcode);
  const parts = normalized.split("-");

  return {
    warehouseCode: parts[0],
    skuCode: parts[1],
    sequence: parts[2],
    raw: normalized,
  };
}

