export const GMAIL_EMAIL_PATTERN = '[A-Za-z0-9._%+-]+@[Gg][Mm][Aa][Ii][Ll]\\.[Cc][Oo][Mm]';
export const GMAIL_EMAIL_TITLE = 'Email address must end with @gmail.com';
export const GMAIL_EMAIL_ERROR = 'Email address must end with @gmail.com.';

/**
 * Validates that a non-empty email ends with the mandatory @gmail.com domain.
 */
export function isGmailAddress(email = '') {
  return /^[a-z0-9._%+-]+@gmail\.com$/i.test(String(email).trim());
}
