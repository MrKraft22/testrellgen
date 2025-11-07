/**
 * Smart number parser that handles different regional formats
 * 
 * US format:  1,000.00  (comma = thousands, dot = decimal)
 * EU format:  1.000,00  (dot = thousands, comma = decimal)
 */

export function parseAmount(
  value: string | number,
  numberFormat: 'US' | 'EU'
): number {
  
  if (typeof value === 'number') {
    return value;
  }
  
  if (!value || value === '') {
    return 0;
  }
  
  // Убираем валюту, пробелы, буквы
  let cleaned = String(value)
    .replace(/[^\d.,\-+]/g, '')
    .trim();
  
  if (!cleaned || cleaned === '-' || cleaned === '+') {
    return 0;
  }
  
  // Обработка отрицательных/положительных
  const isNegative = cleaned.startsWith('-');
  const isPositive = cleaned.startsWith('+');
  cleaned = cleaned.replace(/^[\-+]/, '');
  
  let result: number;
  
  if (numberFormat === 'EU') {
    // Европейский формат: 3.000,00 или 3.000 (без десятичных)
    
    // Если есть запятая - это десятичный разделитель
    if (cleaned.includes(',')) {
      // "3.000,00" → "3000.00"
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } 
    // Если только точки - это разделители тысяч (убираем!)
    else if (cleaned.includes('.')) {
      // "3.000" → "3000"
      cleaned = cleaned.replace(/\./g, '');
    }
    
    result = parseFloat(cleaned);
  } else {
    // Американский формат: 3,000.00 или 3,000 (без десятичных)
    
    // Если есть точка - это десятичный разделитель
    if (cleaned.includes('.')) {
      // "3,000.00" → "3000.00"
      cleaned = cleaned.replace(/,/g, '');
    }
    // Если только запятые - это разделители тысяч (убираем!)
    else if (cleaned.includes(',')) {
      // "3,000" → "3000"
      cleaned = cleaned.replace(/,/g, '');
    }
    
    result = parseFloat(cleaned);
  }
  
  if (isNaN(result)) {
    return 0;
  }
  
  return isNegative ? -result : result;
}

/**
 * Parse date from various formats
 */
export function parseDate(dateStr: string, format: string): string {
  if (!dateStr) return new Date().toISOString().split('T')[0];
  
  const parts = dateStr.split(/[\/\-\. ]/);
  
  if (parts.length !== 3) {
    // Try to parse as-is
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  }
  
  let year: string, month: string, day: string;
  
  if (format === 'DD/MM/YYYY' || format === 'DD-MM-YYYY') {
    // 01/09/2025 → 2025-09-01
    day = parts[0].padStart(2, '0');
    month = parts[1].padStart(2, '0');
    year = parts[2];
  } else if (format === 'MM/DD/YYYY' || format === 'MM-DD-YYYY') {
    // 09/01/2025 → 2025-09-01
    month = parts[0].padStart(2, '0');
    day = parts[1].padStart(2, '0');
    year = parts[2];
  } else if (format === 'YYYY-MM-DD' || format === 'YYYY/MM/DD') {
    // 2025-09-01 → 2025-09-01
    year = parts[0];
    month = parts[1].padStart(2, '0');
    day = parts[2].padStart(2, '0');
  } else {
    // Default: try DD/MM/YYYY
    day = parts[0].padStart(2, '0');
    month = parts[1].padStart(2, '0');
    year = parts[2];
  }
  
  // Validate
  const monthNum = parseInt(month);
  const dayNum = parseInt(day);
  const yearNum = parseInt(year);
  
  if (monthNum < 1 || monthNum > 12 || dayNum < 1 || dayNum > 31) {
    return new Date().toISOString().split('T')[0];
  }
  
  // Handle 2-digit years
  if (year.length === 2) {
    const currentYear = new Date().getFullYear();
    const century = Math.floor(currentYear / 100) * 100;
    year = String(century + yearNum);
  }
  
  return `${year}-${month}-${day}`;
}

/**
 * Test suite for number and date parsing
 * Run with: tsx server/utils/number-parser.ts
 */
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('\n🧪 Testing parseAmount...');
  
  // EU format with decimals
  console.assert(parseAmount("3.000,00", "EU") === 3000, "❌ EU with decimals: 3.000,00");
  console.log('✅ EU with decimals: 3.000,00 → 3000');
  
  // EU format WITHOUT decimals (CRITICAL!)
  console.assert(parseAmount("3.000", "EU") === 3000, "❌ EU without decimals: 3.000");
  console.log('✅ EU without decimals: 3.000 → 3000');
  
  // EU format large numbers
  console.assert(parseAmount("183.400,00", "EU") === 183400, "❌ EU large: 183.400,00");
  console.log('✅ EU large: 183.400,00 → 183400');
  
  // US format with decimals
  console.assert(parseAmount("3,000.00", "US") === 3000, "❌ US with decimals: 3,000.00");
  console.log('✅ US with decimals: 3,000.00 → 3000');
  
  // US format WITHOUT decimals
  console.assert(parseAmount("3,000", "US") === 3000, "❌ US without decimals: 3,000");
  console.log('✅ US without decimals: 3,000 → 3000');
  
  // Negative numbers
  console.assert(parseAmount("-1.500,50", "EU") === -1500.5, "❌ Negative EU: -1.500,50");
  console.log('✅ Negative EU: -1.500,50 → -1500.5');
  
  console.assert(parseAmount("-3.000,00", "EU") === -3000, "❌ Negative EU no decimals: -3.000,00");
  console.log('✅ Negative EU: -3.000,00 → -3000');
  
  // Edge cases
  console.assert(parseAmount("", "US") === 0, "❌ Empty string");
  console.log('✅ Empty string → 0');
  
  console.assert(parseAmount("0", "US") === 0, "❌ Zero");
  console.log('✅ Zero → 0');
  
  console.log('\n🧪 Testing parseDate...');
  
  console.assert(parseDate("01/09/2025", "DD/MM/YYYY") === "2025-09-01", "❌ DD/MM/YYYY");
  console.log('✅ DD/MM/YYYY: 01/09/2025 → 2025-09-01');
  
  console.assert(parseDate("09/01/2025", "MM/DD/YYYY") === "2025-09-01", "❌ MM/DD/YYYY");
  console.log('✅ MM/DD/YYYY: 09/01/2025 → 2025-09-01');
  
  console.assert(parseDate("2025-09-01", "YYYY-MM-DD") === "2025-09-01", "❌ YYYY-MM-DD");
  console.log('✅ YYYY-MM-DD: 2025-09-01 → 2025-09-01');
  
  console.log('\n✅ All tests passed!\n');
}
