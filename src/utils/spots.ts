/**
 * Masks Indian phone numbers for privacy in combobox / summaries.
 * Example: "+91 98105 44332" -> "+91 98105 •••••"
 */
export function maskMobileNumber(phone: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) {
    const prefix = phone.startsWith('+91') ? '+91 ' : '';
    const firstPart = digits.slice(-10, -5);
    return `${prefix}${firstPart} •••••`;
  }
  return phone.replace(/\d(?=\d{3})/g, '•');
}
