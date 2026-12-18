'use client';

import { api } from '@/lib/api';
import type { ItemCut } from '@/lib/cutting';
import { QtyLinesDrawer } from './qty-lines-drawer';

interface SendPiecesDrawerProps {
  open: boolean;
  productCode: string;
  /** Items with complete sets not sent yet. */
  items: ItemCut[];
  onClose: () => void;
  onSaved: (sets: number) => void;
}

/** Cutting → Stitching: send complete sets (no size), never more than are ready. */
export const SendPiecesDrawer = ({ open, productCode, items, onClose, onSaved }: SendPiecesDrawerProps) => (
  <QtyLinesDrawer
    open={open}
    formId="send-form"
    idPrefix="send"
    hideSize
    title="Send to Stitching · {code}"
    titleVars={{ code: productCode }}
    description="Only complete sets go to Stitching. Stitching chooses the size when giving them to a tailor."
    maxLabel="Complete sets"
    inputLabel="Send now"
    inputAria="{item}: sets to send"
    fillLabel="Send all ready"
    totalLabel="{n} complete sets ready to send"
    submitLabel="Send {n} sets"
    emptySubmitLabel="Send sets"
    overKey="Only {n} complete sets are ready"
    emptyKey="Enter the sets to send"
    lines={items.map((i) => ({ item: i.item, size: null, max: i.ready }))}
    submit={(entries, key) => api.transferPieces(productCode, 'cutting', entries, key)}
    onClose={onClose}
    onSaved={onSaved}
  />
);
