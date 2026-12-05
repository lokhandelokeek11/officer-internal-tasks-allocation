import { ClipboardCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Logo({ inverted = false, compact = false }: { inverted?: boolean; compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-lg',
          inverted ? 'bg-white/15 text-white' : 'bg-primary text-primary-foreground',
        )}
      >
        <ClipboardCheck className="h-5 w-5" />
      </div>
      {compact ? null : (
        <div>
          <p className={cn('text-sm font-semibold leading-none tracking-tight', inverted && 'text-white')}>OfficeTrack</p>
          <p className={cn('mt-1 text-xs', inverted ? 'text-white/75' : 'text-muted-foreground')}>Assign. Track. Complete.</p>
        </div>
      )}
    </div>
  )
}
