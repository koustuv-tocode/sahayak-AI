import * as XLSX from 'xlsx';

const CATALOG = [
  {
    sku: 'ELC-101',
    item: 'Wireless Earbuds Pro',
    category: 'Electronics',
    sellingPrice: 129.0,
    purchasePrice: 68.0,
    initialStock: 18,
    demandWeight: 1.45,
  },
  {
    sku: 'ELC-102',
    item: '65W GaN Fast Charger',
    category: 'Electronics',
    sellingPrice: 39.5,
    purchasePrice: 16.5,
    initialStock: 64,
    demandWeight: 1.6,
  },
  {
    sku: 'ELC-103',
    item: 'Smart Desk LED Lamp',
    category: 'Electronics',
    sellingPrice: 58.0,
    purchasePrice: 28.0,
    initialStock: 42,
    demandWeight: 0.0, // Slow-moving / unsold product for demonstration
  },
  {
    sku: 'ELC-104',
    item: 'Portable SSD 1TB',
    category: 'Electronics',
    sellingPrice: 109.0,
    purchasePrice: 64.0,
    initialStock: 12,
    demandWeight: 1.25,
  },
  {
    sku: 'HOM-201',
    item: 'Espresso Pour-Over Kit',
    category: 'Home & Kitchen',
    sellingPrice: 145.0,
    purchasePrice: 74.0,
    initialStock: 26,
    demandWeight: 1.05,
  },
  {
    sku: 'HOM-202',
    item: 'Insulated Tumbler 20oz',
    category: 'Home & Kitchen',
    sellingPrice: 32.0,
    purchasePrice: 12.5,
    initialStock: 95,
    demandWeight: 1.75,
  },
  {
    sku: 'HOM-203',
    item: 'Vintage Ceramic Vase',
    category: 'Home & Kitchen',
    sellingPrice: 46.0,
    purchasePrice: 21.0,
    initialStock: 35,
    demandWeight: 0.05, // Very low performing
  },
  {
    sku: 'BEV-301',
    item: 'Artisan Cold Brew 12oz',
    category: 'Beverages',
    sellingPrice: 5.5,
    purchasePrice: 2.1,
    initialStock: 140,
    demandWeight: 2.2,
  },
  {
    sku: 'BEV-302',
    item: 'Ceremonial Matcha Tin',
    category: 'Beverages',
    sellingPrice: 29.0,
    purchasePrice: 13.0,
    initialStock: 15,
    demandWeight: 1.35,
  },
  {
    sku: 'APP-401',
    item: 'Merino Crewneck Sweater',
    category: 'Apparel',
    sellingPrice: 88.0,
    purchasePrice: 40.0,
    initialStock: 38,
    demandWeight: 1.1,
  },
  {
    sku: 'APP-402',
    item: 'Organic Canvas Tote',
    category: 'Apparel',
    sellingPrice: 28.0,
    purchasePrice: 10.5,
    initialStock: 75,
    demandWeight: 1.5,
  },
  {
    sku: 'SNK-501',
    item: 'Sea Salt Dark Chocolate',
    category: 'Snacks & Pantry',
    sellingPrice: 6.75,
    purchasePrice: 2.65,
    initialStock: 110,
    demandWeight: 2.0,
  },
  {
    sku: 'SNK-502',
    item: 'Spiced Honey Granola',
    category: 'Snacks & Pantry',
    sellingPrice: 12.5,
    purchasePrice: 5.2,
    initialStock: 8,
    demandWeight: 1.4,
  },
];

const STORES = [
  {
    id: 'store-metrotech-hub',
    name: 'MetroTech Hub',
    fileName: 'MetroTech_Hub_Sales_Dec2026.xlsx',
    priceMultiplier: 1.0,
    volumeMultiplier: 1.18,
  },
  {
    id: 'store-urbanmart-central',
    name: 'UrbanMart Central',
    fileName: 'UrbanMart_Central_Sales_Dec2026.xlsx',
    priceMultiplier: 0.94,
    volumeMultiplier: 1.32,
  },
  {
    id: 'store-apex-outlet',
    name: 'Apex Retail Outlet',
    fileName: 'Apex_Retail_Outlet_Dec2026.xlsx',
    priceMultiplier: 1.05,
    volumeMultiplier: 0.88,
  },
  {
    id: 'store-greenleaf-market',
    name: 'GreenLeaf Market',
    fileName: 'GreenLeaf_Market_Dec2026.xlsx',
    priceMultiplier: 0.97,
    volumeMultiplier: 1.05,
  },
];

function createSeededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDemoRetailDataset() {
  const rand = createSeededRandom(20261216);
  const records = [];
  const storeStats = new Map();
  const days = 30;
  const anchorDate = new Date(2026, 11, 16);

  for (const store of STORES) {
    storeStats.set(store.id, {
      id: store.id,
      name: store.name,
      fileName: store.fileName,
      sheetName: 'Sales_Report',
      fileSize: 48200 + Math.round(rand() * 14000),
      uploadedAt: '2026-12-16T09:00:00.000Z',
      rowCount: 0,
      isDemo: true,
    });

    for (const prod of CATALOG) {
      let remainingStock = prod.initialStock + Math.round(rand() * 25);
      const sellingPrice = Number((prod.sellingPrice * store.priceMultiplier).toFixed(2));
      const purchasePrice = prod.purchasePrice;

      // Distribute sales over 30 days
      for (let d = days - 1; d >= 0; d--) {
        const dt = new Date(anchorDate);
        dt.setDate(anchorDate.getDate() - d);
        const dateStr = dt.toISOString().slice(0, 10);
        const isWeekend = dt.getDay() === 0 || dt.getDay() === 6;
        const weekendLift = isWeekend ? 1.25 : 1.0;

        if (prod.demandWeight === 0) {
          // Record one inventory snapshot row for unsold item so it appears in stock/unsold metrics
          if (d === 0) {
            records.push({
              id: `${store.id}-${dateStr}-${prod.sku}`,
              storeId: store.id,
              store: store.name,
              date: dateStr,
              sku: prod.sku,
              item: prod.item,
              category: prod.category,
              sellingPrice,
              purchasePrice,
              sold: 0,
              unsold: remainingStock,
              stock: remainingStock,
              revenue: 0,
              profit: 0,
              hasCostData: true,
              sourceFile: store.fileName,
              sheetName: 'Sales_Report',
            });
            storeStats.get(store.id).rowCount += 1;
          }
          continue;
        }

        const sellProbability = Math.min(0.92, 0.36 * prod.demandWeight);
        if (rand() > sellProbability && d !== 0) continue;

        const baseUnits = prod.sellingPrice < 15 ? 7 : prod.sellingPrice < 50 ? 3 : 1.4;
        const sold =
          d === 0 && prod.demandWeight < 0.2
            ? 0
            : Math.max(1, Math.round((0.5 + rand() * 1.1) * baseUnits * prod.demandWeight * store.volumeMultiplier * weekendLift));

        remainingStock = Math.max(3, remainingStock - Math.min(sold, 2));
        const revenue = Number((sold * sellingPrice).toFixed(2));
        const profit = Number((sold * (sellingPrice - purchasePrice)).toFixed(2));

        records.push({
          id: `${store.id}-${dateStr}-${prod.sku}`,
          storeId: store.id,
          store: store.name,
          date: dateStr,
          sku: prod.sku,
          item: prod.item,
          category: prod.category,
          sellingPrice,
          purchasePrice,
          sold,
          unsold: remainingStock,
          stock: remainingStock,
          revenue,
          profit,
          hasCostData: true,
          sourceFile: store.fileName,
          sheetName: 'Sales_Report',
        });
        storeStats.get(store.id).rowCount += 1;
      }
    }
  }

  return {
    stores: Array.from(storeStats.values()),
    records,
  };
}

export function downloadSampleExcelTemplate(storeLabel = 'Sample_Retailer_Store') {
  const { records } = generateDemoRetailDataset();
  const sampleStoreRecords = records.filter((r) => r.store === 'MetroTech Hub').slice(0, 60);

  const exportRows = sampleStoreRecords.map((r) => ({
    Date: r.date,
    Store: storeLabel.replace(/_/g, ' '),
    SKU: r.sku,
    'Product Name': r.item,
    Category: r.category,
    'Selling Price': r.sellingPrice,
    'Purchase Price': r.purchasePrice,
    'Products Sold': r.sold,
    'Unsold Products': r.unsold,
    'Available Stock': r.stock,
    Revenue: r.revenue,
    Profit: r.profit,
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Retail_Sales');
  XLSX.writeFile(workbook, `${storeLabel}.xlsx`);
}
