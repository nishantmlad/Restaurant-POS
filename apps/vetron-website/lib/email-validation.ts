const BLOCKED_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "test.org",
  "fake.com",
  "dummy.com",
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "yopmail.com",
  "10minutemail.com",
  "throwawaymail.com",
  "trashmail.com",
  "sharklasers.com",
]);

const BLOCKED_TLDS = new Set(["test", "local", "invalid", "example", "localhost"]);

/**
 * Returns an error message if the email looks like a dummy/disposable address,
 * or null if it is acceptable.
 */
export function getDummyEmailError(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex <= 0) return "Please enter a valid email address";

  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const tld = domain.split(".").pop() ?? "";

  if (BLOCKED_DOMAINS.has(domain) || BLOCKED_TLDS.has(tld)) {
    return "Please use a real business or personal email address (dummy/disposable emails are not allowed).";
  }

  if (/^(test|demo|fake|dummy|asdf|qwerty|123456)$/.test(local) && domain.startsWith("test")) {
    return "Please use a real business or personal email address (dummy emails are not allowed).";
  }

  return null;
}
