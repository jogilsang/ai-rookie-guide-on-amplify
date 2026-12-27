// The pages are static and Amplify hosting config has no header setting, so the policy ships in a <meta> tag.
// frame-ancestors cannot be set this way; the CDN already adds HSTS and nosniff.
export function contentSecurityPolicy(backendUrl: string, frameUrls: string[]): string {
  const origin = (u: string) => new URL(u).origin;
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'", // the moving pictures use inline animation styles
    "img-src 'self' data:",
    `connect-src 'self' ${origin(backendUrl)}`,
    `frame-src ${[...new Set(frameUrls.map(origin))].join(' ')}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}
