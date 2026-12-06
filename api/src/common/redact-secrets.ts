export function redactSecrets(value: string): string {
  return value
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, '$1[REDACTED]$2')
    .replace(/(mongodb(?:\+srv)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, '$1[REDACTED]$2')
    .replace(/(redis(?:s)?:\/\/[^:\s]*:)[^@\s]+(@)/gi, '$1[REDACTED]$2')
    .replace(/(mysql:\/\/[^:\s]+:)[^@\s]+(@)/gi, '$1[REDACTED]$2');
}
