export function apiUrl(path: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL
    ?? (process.env.NODE_ENV === "development" ? "http://localhost:3002" : "");

  return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
