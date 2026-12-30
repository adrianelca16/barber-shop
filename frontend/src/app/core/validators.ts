export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_REGEX = /^\+?[0-9]{7,18}$/;

export function isValidEmail(value?: string | null): boolean {
  if (!value) return false;
  return EMAIL_REGEX.test(value.trim());
}

export function isValidPhone(value?: string | null): boolean {
  if (!value) return false;
  return PHONE_REGEX.test(value.trim());
}
