import { ListOrdered, Grid2x2Check } from 'lucide-react';
import type { ListKind } from '@/lib/types';

export function KindIcon({
  kind,
  className = 'w-4 h-4',
}: {
  kind: ListKind;
  className?: string;
}) {
  if (kind === 'slots') {
    return <Grid2x2Check className={className} />;
  }
  return <ListOrdered className={className} />;
}
