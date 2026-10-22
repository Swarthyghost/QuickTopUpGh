import { Skeleton } from "@/components/admin/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-36 rounded-card" />)}</div>
      <Skeleton className="h-24 rounded-card" />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]"><Skeleton className="h-80 rounded-card" /><Skeleton className="h-80 rounded-card" /></div>
    </div>
  );
}
