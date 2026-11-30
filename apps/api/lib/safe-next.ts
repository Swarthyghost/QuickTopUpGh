// Only allow same-site paths as post-login destinations.
export const safeNext = (next: string | null, fallback = "/") =>
  next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
