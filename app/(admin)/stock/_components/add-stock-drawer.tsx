'use client';

import { TriangleAlert } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Field, Input, Select, describedBy } from '@/components/ui/field';
import { Loader } from '@/components/ui/loader';
import { Segmented } from '@/components/ui/segmented';
import { useApiData } from '@/hooks/use-api-data';
import { api, errorMessage } from '@/lib/api';
import type { Msg } from '@/lib/cutting';
import { fabricKey } from '@/lib/fabric';
import { formatQuantity } from '@/lib/format';
import { WIDTH_LABEL } from '@/lib/garment';
import { t as tNow, useT } from '@/lib/i18n';
import { checkStockQuantity, cuttingLeftover, type LeftoverSource, type StockFabric } from '@/lib/stock';
import { toast } from '@/lib/toast-store';
import type { Unit } from '@/lib/types';
import { newRequestKey, tm } from '../../production-orders/_components/msg';
import { PurchaseForm } from './purchase-form';

interface AddStockDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Something was put in stock. The drawer stays open for the product's other fabrics. */
  onChanged: () => void;
}

/**
 * Put fabric in stock: the leftover of a product (from the store, or the rest in Cutting when cutting is finished),
 * or fabric that was purchased without a product.
 */
export const AddStockDrawer = ({ open, onClose, onChanged }: AddStockDrawerProps) => {
  const t = useT();
  const [kind, setKind] = useState<'leftover' | 'purchase'>('leftover');
  const [saving, setSaving] = useState(false);
  const [code, setCode] = useState('');
  const products = useApiData(() => (open ? api.listProducts() : Promise.resolve(null)), [open]);
  const { data, error, loading, reload } = useApiData(() => (open && code ? api.productStock(code) : Promise.resolve(null)), [open, code]);
  /** The line whose form is open; one at a time. */
  const [line, setLine] = useState<string | null>(null);

  const saved = (f: StockFabric) => {
    setLine(null);
    toast(() => tNow('{code}: {item} put in stock', { code, item: tNow(f.item) }));
    void reload();
    onChanged();
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={t('Put in stock')}
      description={
        kind === 'purchase'
          ? t('New fabric that is not for a product yet. Give it to a product from the stock.')
          : t('Fabric this product does not need any more. Another product can then use it.')
      }
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('Close')}
          </Button>
          {kind === 'purchase' && (
            <Button variant="primary" type="submit" form="purchase-form" loading={saving}>
              {saving ? t('Saving…') : t('Put in stock')}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <Segmented
          name="stock-kind"
          legend={t('What goes in stock')}
          options={[
            { value: 'leftover', label: t('Left over from a product') },
            { value: 'purchase', label: t('Purchased') },
          ]}
          value={kind}
          disabled={saving}
          onChange={setKind}
        />
        {kind === 'purchase' ? (
          <PurchaseForm
            formId="purchase-form"
            saving={saving}
            onSaving={setSaving}
            onSaved={() => {
              onChanged();
              onClose();
            }}
          />
        ) : (
          <>
            <Field id="stock-product" label={t('Product')} required error={products.error ?? undefined}>
              <Select
                id="stock-product"
                value={code}
                disabled={!products.data}
                aria-required="true"
                onChange={(e) => {
                  setCode(e.target.value);
                  setLine(null);
                }}
              >
                <option value="">{products.data || products.error ? t('Choose a product') : t('Loading')}</option>
                {(products.data?.products ?? []).map((p) => (
                  <option key={p.productCode} value={p.productCode}>
                    {p.productName ? `${p.productCode} · ${p.productName}` : p.productCode}
                  </option>
                ))}
              </Select>
            </Field>
            {!code ? null : loading ? (
              <Loader className="h-40 rounded-md bg-surface-100" />
            ) : error || !data ? (
              <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
                {error ?? t('Product not found.')}
              </p>
            ) : (
              data.fabrics.map((f) => (
                <FabricCard
                  key={f.item}
                  code={code}
                  fabric={f}
                  inStock={data.materials.find((m) => m.item === f.item)?.available ?? 0}
                  openLine={line}
                  onOpen={setLine}
                  onSaved={() => saved(f)}
                />
              ))
            )}
          </>
        )}
      </div>
    </Drawer>
  );
};

interface FabricCardProps {
  code: string;
  fabric: StockFabric;
  /** Of this fabric, in stock already. */
  inStock: number;
  openLine: string | null;
  onOpen: (line: string | null) => void;
  onSaved: () => void;
}

const FabricCard = ({ code, fabric: f, inStock, openLine, onOpen, onSaved }: FabricCardProps) => {
  const t = useT();
  const { unit, cutting } = f;
  const state = cuttingLeftover(f);
  const q = (n: number) => formatQuantity(n, unit ?? 'METERS');
  const form = (source: LeftoverSource, available: number, fixed: number | null) => ({
    code,
    fabric: f,
    unit: unit ?? ('METERS' as const),
    source,
    available,
    fixed,
    open: openLine === `${f.item}|${source}`,
    onOpen: () => onOpen(`${f.item}|${source}`),
    onClose: () => onOpen(null),
    onSaved,
  });
  return (
    <fieldset className="rounded-lg border border-border px-4 pb-4 pt-2">
      <legend className="flex flex-wrap items-center gap-2 px-1 text-heading text-ink">
        {t(f.item)}
        {f.width && <Badge tone="muted">{t(WIDTH_LABEL[f.width])}</Badge>}
        {state === 'FINISHED' && <Badge tone="ok">{t('Cutting finished')}</Badge>}
      </legend>
      {unit === null ? (
        <p className="text-caption text-ink-muted">{t('Not received yet')}</p>
      ) : (
        <div className="divide-y divide-border">
          {inStock > 0 && <Line label={t('In stock now')} value={q(inStock)} />}
          <Line label={t('In the raw material store')} value={q(f.inStore)}>
            {f.inStore > 0 && <PutForm {...form('RAW_MATERIAL', f.inStore, null)} />}
          </Line>
          {state !== 'NONE' && (
            <Line
              label={t('Left over in Cutting')}
              value={state === 'FINISHED' ? t('{q} went to stock', { q: q(cutting.movedToStock) }) : cutting.leftover === null ? t('Count the pieces') : q(cutting.leftover)}
              help={
                state === 'WAITING'
                  ? t('{q} is on the way to Cutting. Cutting has to receive it before cutting can be finished.', { q: q(cutting.onTheWay) })
                  : state === 'USED_UP'
                    ? t('Nothing is left over.')
                    : undefined
              }
            >
              {/* Pieces: at most what Cutting received. */}
              {state === 'READY' && <PutForm {...form('CUTTING', cutting.received, unit === 'METERS' ? (cutting.leftover ?? 0) : null)} />}
            </Line>
          )}
        </div>
      )}
    </fieldset>
  );
};

const Line = ({ label, value, help, children }: { label: string; value: string; help?: string; children?: ReactNode }) => (
  <div className="py-3 last:pb-0">
    <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-label">
      <span className="font-normal text-ink-muted">{label}</span>
      <span className="tabular text-ink">{value}</span>
    </p>
    {help && <p className="mt-1 text-caption font-normal text-ink-muted">{help}</p>}
    {children}
  </div>
);

interface PutFormProps {
  code: string;
  fabric: StockFabric;
  unit: Unit;
  source: LeftoverSource;
  available: number;
  /** Meters left in Cutting: all of it goes, nothing to type. */
  fixed: number | null;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSaved: () => void;
}

/** A button that opens the quantity and note for one line. */
const PutForm = ({ code, fabric: f, unit, source, available, fixed, open, onOpen, onClose, onSaved }: PutFormProps) => {
  const t = useT();
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<Msg | null>(null);
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const requestKey = useRef(newRequestKey());
  const id = `put-${fabricKey(f.item)}-${source}`;
  const finishing = source === 'CUTTING';
  const changed = () => {
    setError(null);
    setFormError(null);
    requestKey.current = newRequestKey();
  };

  if (!open)
    return (
      <Button
        size="sm"
        className="mt-2"
        onClick={onOpen}
        aria-label={finishing ? t('Finish cutting of {item}', { item: t(f.item) }) : t('Put {item} from the store in stock', { item: t(f.item) })}
      >
        {finishing ? t('Finish cutting') : t('Put in stock')}
      </Button>
    );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const q = fixed === null ? checkStockQuantity(quantity, unit, available) : null;
    if (q?.error) {
      setError(q.error);
      document.getElementById(`${id}-quantity`)?.focus();
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.addToStock(code, { materialType: f.item, source, ...(q ? { quantity: q.value } : {}), ...(note.trim() ? { note: note.trim() } : {}) }, requestKey.current);
      onSaved();
    } catch (e) {
      setFormError(e);
      setSaving(false);
    }
  };

  const problem = tm(t, error ?? undefined);
  return (
    <form noValidate onSubmit={submit} className="mt-3 flex flex-col gap-4 rounded-md bg-surface-50 p-3">
      {finishing && (
        <div className="flex items-start gap-2 text-label text-ink">
          <TriangleAlert aria-hidden size={16} strokeWidth={1.8} className="mt-0.5 shrink-0 text-warning" />
          <div className="flex flex-col gap-1">
            <p>{t('Cutting of {item} closes: no more can be sent to Cutting or recorded as used.', { item: t(f.item) })}</p>
            {fixed !== null && f.cutting.used !== null && (
              <p className="font-normal">
                {t('Cutting received {received} and recorded {used} as used. Check that this is complete: the other {left} goes to stock.', {
                  received: formatQuantity(f.cutting.received, unit),
                  used: formatQuantity(f.cutting.used, unit),
                  left: formatQuantity(fixed, unit),
                })}
              </p>
            )}
          </div>
        </div>
      )}
      {fixed === null && (
        <Field
          id={`${id}-quantity`}
          label={finishing ? t('Pieces left over') : unit === 'PIECES' ? t('Pieces for stock') : t('Meters for stock')}
          required
          help={finishing ? t('Cutting received {q}.', { q: formatQuantity(available, unit) }) : undefined}
          error={problem}
        >
          <div className="flex items-center gap-2">
            <Input
              id={`${id}-quantity`}
              autoFocus
              inputMode={unit === 'PIECES' ? 'numeric' : 'decimal'}
              autoComplete="off"
              placeholder="0"
              className="tabular w-40"
              value={quantity}
              invalid={Boolean(problem)}
              aria-required="true"
              aria-describedby={describedBy(`${id}-quantity`, finishing, problem)}
              onChange={(e) => {
                setQuantity(e.target.value.replace(',', '.'));
                changed();
              }}
            />
            {!finishing && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setQuantity(String(available));
                  changed();
                }}
              >
                {t('All of it')}
              </Button>
            )}
          </div>
        </Field>
      )}
      <Field id={`${id}-note`} label={t('Note')} optional>
        <Input
          id={`${id}-note`}
          autoComplete="off"
          maxLength={500}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            changed();
          }}
        />
      </Field>
      {formError !== null && (
        <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-label text-danger">
          {errorMessage(formError)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" type="submit" loading={saving}>
          {saving ? t('Saving…') : finishing ? t('Finish cutting and put in stock') : t('Put in stock')}
        </Button>
        <Button size="sm" disabled={saving} onClick={onClose}>
          {t('Cancel')}
        </Button>
      </div>
    </form>
  );
};
