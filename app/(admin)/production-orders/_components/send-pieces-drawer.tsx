'use client';

import { api } from '@/lib/api';
import { itemHasSize } from '@/lib/constants';
import type { ItemCut } from '@/lib/cutting';
import { QtyLinesDrawer, type QtyLine } from './qty-lines-drawer';

/** Complete sets ready for Stitching, one line per item and size (a Dupatta has no size). */
export const readyLines = (items: ItemCut[]): QtyLine[] =>
  items.flatMap((i) =>
    i.sizes.filter((s) => s.ready > 0 && (s.size !== null || !itemHasSize(i.item))).map((s) => ({ item: i.item, size: s.size, max: s.ready })),
  );

interface SendPiecesDrawerProps {
  open: boolean;
  productCode: string;
  lines: QtyLine[];
  onClose: () => void;
  onSaved: (sets: number) => void;
}

/** Cutting → Stitching: hand over complete sets per size, never more than are ready. */
export const SendPiecesDrawer = ({ open, productCode, lines, onClose, onSaved }: SendPiecesDrawerProps) => (
  <QtyLinesDrawer
    open={open}
    formId="send-form"
    idPrefix="send"
    title="Send to Stitching · {code}"
    titleVars={{ code: productCode }}
    description="Only complete sets go to Stitching, size by size. A Dupatta has no size."
    maxLabel="Complete sets"
    inputLabel="Send now"
    inputAria="{item} {size}: sets to send"
    fillLabel="Send all ready"
    totalLabel="{n} complete sets ready to send"
    submitLabel="Send {n} sets"
    emptySubmitLabel="Send sets"
    overKey="Only {n} complete sets are ready"
    emptyKey="Enter the sets to send"
    lines={lines}
    submit={(entries, key) => api.transferPieces(productCode, 'cutting', entries, key)}
    onClose={onClose}
    onSaved={onSaved}
  />
);
