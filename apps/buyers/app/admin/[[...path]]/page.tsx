import { redirect } from "next/navigation";

export default async function AdminRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { path } = await params;
  const query = await searchParams;
  const pathname = path?.length ? `/admin/${path.join("/")}` : "/admin";
  const url = new URL(pathname, "https://admin.quicktopupgh.com");

  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") url.searchParams.set(key, value);
  }

  redirect(url.toString());
}
