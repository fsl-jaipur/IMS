'use client';

import { Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { IconButton } from '@/components/ui/icon-button';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { cn } from '@/lib/cn';
import { formatMeters, initials } from '@/lib/format';
import type { Product } from '@/lib/types';

interface ProductsTableProps {
  products: Product[];
  highlightId: string | null;
  onEdit: (product: Product) => void;
}

export const ProductsTable = ({ products, highlightId, onEdit }: ProductsTableProps) => (
  <Table label="Products">
    <THead>
      <tr>
        <TH>Product</TH>
        <TH>Category</TH>
        <TH>Sizes in one set</TH>
        <TH className="text-right">Fabric / piece</TH>
        <TH>Workflow</TH>
        <TH>Status</TH>
        <TH>
          <span className="sr-only">Actions</span>
        </TH>
      </tr>
    </THead>
    <TBody>
      {products.map((p) => (
        <TR key={p.id} className={cn(highlightId === p.id && 'animate-highlight')}>
          <TD>
            <div className="flex min-w-[220px] items-center gap-3">
              <span
                aria-hidden
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-fabric-50 text-caption text-fabric-700"
              >
                {initials(p.name)}
              </span>
              <div className="min-w-0">
                <p className="text-label text-ink">{p.name}</p>
                <p className="text-caption font-normal text-ink-muted">
                  {p.sku} · {p.fabric}
                </p>
              </div>
            </div>
          </TD>
          <TD className="whitespace-nowrap">{p.category}</TD>
          <TD>
            <ul className="flex flex-wrap gap-1" aria-label={`Sizes: ${p.sizes.join(', ')}`}>
              {p.sizes.map((s) => (
                <li
                  key={s}
                  className="rounded-sm border border-border bg-surface-50 px-1.5 py-px text-caption text-ink"
                >
                  {s}
                </li>
              ))}
            </ul>
            <p className="mt-1 whitespace-nowrap text-caption font-normal text-ink-muted">
              {p.sizes.length} pieces per set
            </p>
          </TD>
          <TD className="tabular whitespace-nowrap text-right">{formatMeters(p.metersPerPiece)}</TD>
          <TD className="whitespace-nowrap">
            <p>{p.stages.length} stages</p>
            {p.stages.includes('Hand work') && (
              <p className="text-caption font-normal text-production-700">incl. hand work</p>
            )}
          </TD>
          <TD>
            <Badge tone={p.status === 'Active' ? 'ok' : 'muted'}>{p.status}</Badge>
          </TD>
          <TD className="text-right">
            <IconButton label={`Edit ${p.name}`} onClick={() => onEdit(p)}>
              <Pencil size={16} strokeWidth={1.8} />
            </IconButton>
          </TD>
        </TR>
      ))}
    </TBody>
  </Table>
);
