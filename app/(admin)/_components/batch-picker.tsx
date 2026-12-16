'use client';

import { Select } from '@/components/ui/field';
import { useDataStore } from '@/lib/store';
import type { Batch } from '@/lib/types';

const ALL = 'all';

export const BatchPicker = ({ batches }: { batches: Batch[] }) => {
  const selectedBatchId = useDataStore((s) => s.selectedBatchId);
  const selectBatch = useDataStore((s) => s.selectBatch);

  return (
    <div className="w-56 max-w-full">
      <label htmlFor="batch-picker" className="sr-only">
        Show batch
      </label>
      <Select
        id="batch-picker"
        value={selectedBatchId ?? ALL}
        onChange={(e) => selectBatch(e.target.value === ALL ? null : e.target.value)}
      >
        <option value={ALL}>All active batches</option>
        {batches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.id} · {b.orderId}
          </option>
        ))}
      </Select>
    </div>
  );
};
