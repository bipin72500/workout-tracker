export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-lg ${className}`} aria-hidden="true" />
}

export function PageSkeleton() {
  return (
    <div className="space-y-4 p-1" role="status" aria-label="Loading data">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-10 w-28 rounded-xl" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="h-52 rounded-2xl" />
      <Skeleton className="h-44 rounded-2xl" />
      <span className="sr-only">Loading your cloud workout data...</span>
    </div>
  )
}
