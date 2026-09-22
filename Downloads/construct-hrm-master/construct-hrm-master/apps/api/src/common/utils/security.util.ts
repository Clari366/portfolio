/**
 * Data Masking & Security Utilities
 * Compliant with Digital Personal Data Protection Act (DPDPA) & UIDAI Aadhaar Masking Regulations
 */

export function maskAadhaar(aadhaar: string | null | undefined): string {
  if (!aadhaar) return '';
  const cleaned = aadhaar.replace(/[\s-]/g, '');
  if (cleaned.length < 4) return 'XXXX-XXXX-XXXX';
  const lastFour = cleaned.slice(-4);
  return `XXXX-XXXX-${lastFour}`;
}

export function maskBankAccount(accountNumber: string | null | undefined): string {
  if (!accountNumber) return '';
  const cleaned = accountNumber.replace(/[\s-]/g, '');
  if (cleaned.length <= 4) return '******' + cleaned;
  return '*'.repeat(Math.max(4, cleaned.length - 4)) + cleaned.slice(-4);
}

export function maskPan(pan: string | null | undefined): string {
  if (!pan) return '';
  const cleaned = pan.trim().toUpperCase();
  if (cleaned.length !== 10) return 'XXXXX0000X';
  return `${cleaned.slice(0, 2)}XXX${cleaned.slice(5, 9)}${cleaned.slice(9)}`;
}

export function sanitizeEmployeeKYC(employee: any, allowFullSensitiveAccess: boolean = false): any {
  if (!employee) return employee;
  if (allowFullSensitiveAccess) return employee;

  return {
    ...employee,
    aadharNumber: employee.aadharNumber ? maskAadhaar(employee.aadharNumber) : null,
    bankAccountNumber: employee.bankAccountNumber ? maskBankAccount(employee.bankAccountNumber) : null,
    panNumber: employee.panNumber ? maskPan(employee.panNumber) : null,
  };
}
