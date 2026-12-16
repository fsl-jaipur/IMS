import type { Batch, FabricLot, Manager, Product, Stage } from './types';

const pieces = (values: [number, number, number, number, number, number]): Record<Stage, number> => ({
  Cutting: values[0],
  Stitching: values[1],
  'Hand work': values[2],
  Finishing: values[3],
  'Quality check': values[4],
  'Set assembly': values[5],
});

const ALL: Stage[] = ['Cutting', 'Stitching', 'Hand work', 'Finishing', 'Quality check', 'Set assembly'];
const NO_HAND_WORK: Stage[] = ['Cutting', 'Stitching', 'Finishing', 'Quality check', 'Set assembly'];

export const seedLots: FabricLot[] = [
  { lot: 'LC1001', fabric: 'Cotton cambric, white', totalMeters: 2000, metersLeft: 640, rolls: 12 },
  { lot: 'LC1002', fabric: 'Rayon slub, mustard', totalMeters: 1600, metersLeft: 1180, rolls: 9 },
  { lot: 'LC1003', fabric: 'Georgette, off-white', totalMeters: 1450, metersLeft: 1450, rolls: 9 },
  { lot: 'LC0998', fabric: 'Cotton print, indigo', totalMeters: 1800, metersLeft: 90, rolls: 8 },
];

export const seedProducts: Product[] = [
  {
    id: 'p-ank-01',
    name: 'Anarkali kurta set',
    sku: 'KS-ANK-01',
    category: 'Kurta set',
    fabric: 'Cotton cambric',
    metersPerPiece: 3.2,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    stages: ALL,
    status: 'Active',
    createdAt: '2026-09-02',
  },
  {
    id: 'p-str-04',
    name: 'Straight cotton kurti',
    sku: 'KT-STR-04',
    category: 'Kurti',
    fabric: 'Rayon slub',
    metersPerPiece: 2.4,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    stages: NO_HAND_WORK,
    status: 'Active',
    createdAt: '2026-09-14',
  },
  {
    id: 'p-chk-02',
    name: 'Chikankari kurti',
    sku: 'KT-CHK-02',
    category: 'Kurti',
    fabric: 'Georgette',
    metersPerPiece: 2.6,
    sizes: ['M', 'L', 'XL', 'XXL'],
    stages: ALL,
    notes: 'Hand work is done by the outside karigar unit. Count pieces out and back.',
    status: 'Active',
    createdAt: '2026-10-01',
  },
  {
    id: 'p-kpz-03',
    name: 'Kurta palazzo set',
    sku: 'PS-KPZ-03',
    category: 'Palazzo set',
    fabric: 'Cotton print',
    metersPerPiece: 4.1,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    stages: NO_HAND_WORK,
    status: 'Active',
    createdAt: '2026-10-11',
  },
  {
    id: 'p-aln-07',
    name: 'A-line printed kurti',
    sku: 'KT-ALN-07',
    category: 'Kurti',
    fabric: 'Cotton print',
    metersPerPiece: 2.3,
    sizes: ['S', 'M', 'L', 'XL', 'XXL', '3XL'],
    stages: NO_HAND_WORK,
    status: 'Active',
    createdAt: '2026-11-03',
  },
  {
    id: 'p-mir-01',
    name: 'Mirror work short kurti',
    sku: 'KT-MIR-01',
    category: 'Kurti',
    fabric: 'Rayon',
    metersPerPiece: 1.8,
    sizes: ['S', 'M', 'L', 'XL'],
    stages: ALL,
    status: 'Draft',
    createdAt: '2026-12-08',
  },
];

export const seedBatches: Batch[] = [
  {
    id: 'B-2411-07',
    productId: 'p-kpz-03',
    orderId: 'PO-109',
    lot: 'LC0998',
    rollsAllocated: 8,
    plannedPieces: 520,
    due: '2026-12-16',
    currentStage: 'Set assembly',
    piecesAt: pieces([0, 0, 0, 0, 0, 150]),
    finishedSets: 74,
    rework: 0,
    rejected: 6,
    blockedBy: 'XXL short by 12 pieces',
  },
  {
    id: 'B-2412-01',
    productId: 'p-ank-01',
    orderId: 'PO-118',
    lot: 'LC1001',
    rollsAllocated: 7,
    plannedPieces: 600,
    due: '2026-12-22',
    currentStage: 'Hand work',
    piecesAt: pieces([0, 60, 140, 120, 40, 180]),
    finishedSets: 12,
    rework: 14,
    rejected: 6,
  },
  {
    id: 'B-2412-02',
    productId: 'p-str-04',
    orderId: 'PO-121',
    lot: 'LC1002',
    rollsAllocated: 6,
    plannedPieces: 500,
    due: '2026-12-28',
    currentStage: 'Stitching',
    piecesAt: pieces([120, 380, 0, 0, 0, 0]),
    finishedSets: 0,
    rework: 0,
    rejected: 0,
  },
  {
    id: 'B-2412-03',
    productId: 'p-chk-02',
    orderId: 'PO-121',
    lot: 'LC1003',
    rollsAllocated: 9,
    plannedPieces: 400,
    due: '2027-01-04',
    currentStage: 'Production batch',
    piecesAt: pieces([0, 0, 0, 0, 0, 0]),
    finishedSets: 0,
    rework: 0,
    rejected: 0,
  },
];

export const seedManagers: Manager[] = [
  {
    id: 'm-vikas',
    name: 'Vikas Agarwal',
    phone: '9829041122',
    email: 'vikas@kurtaims.in',
    role: 'Production manager',
    areas: ['All stages'],
    status: 'Active',
    createdAt: '2026-08-01',
  },
  {
    id: 'm-ramesh',
    name: 'Ramesh Kumawat',
    phone: '9414287365',
    role: 'Stage supervisor',
    areas: ['Cutting'],
    status: 'Active',
    createdAt: '2026-08-04',
  },
  {
    id: 'm-sunita',
    name: 'Sunita Sharma',
    phone: '9783156240',
    email: 'sunita@kurtaims.in',
    role: 'Stage supervisor',
    areas: ['Stitching', 'Finishing'],
    status: 'Active',
    createdAt: '2026-08-04',
  },
  {
    id: 'm-imran',
    name: 'Imran Qureshi',
    phone: '9001473518',
    role: 'Stage supervisor',
    areas: ['Hand work'],
    status: 'Invited',
    createdAt: '2026-12-10',
  },
  {
    id: 'm-pooja',
    name: 'Pooja Meena',
    phone: '9649820317',
    role: 'Stage supervisor',
    areas: ['Quality check', 'Set assembly'],
    status: 'Active',
    createdAt: '2026-09-18',
  },
  {
    id: 'm-deepak',
    name: 'Deepak Saini',
    phone: '8955302741',
    role: 'Store manager',
    areas: ['Fabric inward'],
    status: 'Active',
    createdAt: '2026-08-12',
  },
];

export interface SeedData {
  products: Product[];
  managers: Manager[];
  batches: Batch[];
  lots: FabricLot[];
}

/** Fresh deep copies so the store never mutates the seed arrays. */
export const createSeed = (): SeedData =>
  JSON.parse(
    JSON.stringify({ products: seedProducts, managers: seedManagers, batches: seedBatches, lots: seedLots }),
  ) as SeedData;
