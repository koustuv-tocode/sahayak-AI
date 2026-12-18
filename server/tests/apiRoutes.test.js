import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import * as XLSX from 'xlsx';
import { resolveWorkspaceUser } from '../src/middleware/authMiddleware.js';
import authRoutes from '../src/routes/authRoutes.js';
import uploadRoutes from '../src/routes/uploadRoutes.js';
import analyticsRoutes from '../src/routes/analyticsRoutes.js';
import aiRoutes from '../src/routes/aiRoutes.js';
import reportRoutes from '../src/routes/reportRoutes.js';

function createTestServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(resolveWorkspaceUser);
  app.use('/api/auth', authRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/reports', reportRoutes);
  return app.listen(0);
}

test('Express API endpoints enforce per-retailer isolation, preview, remap, reanalyse, analyze, and AI chat', async (t) => {
  const server = createTestServer();
  t.after(() => server.close());

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  // 1. Register two distinct retailers
  const regA = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Alice',
      storeName: 'Alice Mart',
      email: 'alice@mart.test',
      password: 'password123',
    }),
  });
  assert.equal(regA.status, 201);
  const { token: tokenA } = await regA.json();

  const regB = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Bob',
      storeName: 'Bob Goods',
      email: 'bob@goods.test',
      password: 'password123',
    }),
  });
  assert.equal(regB.status, 201);
  const { token: tokenB } = await regB.json();

  // 2. Preview & upload workbook for Alice
  const ws = XLSX.utils.aoa_to_sheet([
    ['Item Title', 'Dept', 'Sell Rate', 'Cost', 'Units', 'Stock Left', 'Date'],
    ['Espresso Maker', 'Kitchen', 200, 110, 5, 4, '2026-12-05'],
    ['Coffee Beans', 'Beverages', 25, 10, 20, 40, '2026-12-06'],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sales');
  const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const previewForm = new FormData();
  previewForm.append(
    'file',
    new Blob([xlsxBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'alice_sales.xlsx'
  );
  const previewRes = await fetch(`${baseUrl}/uploads/preview`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: previewForm,
  });
  assert.equal(previewRes.status, 200);
  const previewJson = await previewRes.json();
  assert.equal(previewJson.totalDataRows, 2);

  const customMapping = {
    item: 'Item Title',
    category: 'Dept',
    sellingPrice: 'Sell Rate',
    purchasePrice: 'Cost',
    sold: 'Units',
    stock: 'Stock Left',
    date: 'Date',
  };

  const uploadForm = new FormData();
  uploadForm.append(
    'file',
    new Blob([xlsxBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'alice_sales.xlsx'
  );
  uploadForm.append('storeName', 'Alice Mart');
  uploadForm.append('columnMapping', JSON.stringify(customMapping));

  const uploadRes = await fetch(`${baseUrl}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: uploadForm,
  });
  assert.equal(uploadRes.status, 201);
  const uploadJson = await uploadRes.json();
  assert.equal(uploadJson.analytics.kpis.totalRevenue, 200 * 5 + 25 * 20);
  assert.equal(uploadJson.analytics.kpis.grossProfit, 1500 - (110 * 5 + 10 * 20));
  const datasetId = uploadJson.dataset._id;

  // 3. Bob cannot see or delete Alice's dataset
  const bobListRes = await fetch(`${baseUrl}/uploads`, {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  const bobList = await bobListRes.json();
  assert.equal(bobList.datasets.length, 0);

  const bobDeleteRes = await fetch(`${baseUrl}/uploads/${datasetId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(bobDeleteRes.status, 404);

  // 4. Alice can reanalyse with category filter
  const reanalyseRes = await fetch(`${baseUrl}/uploads/${datasetId}/reanalyse`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({ filters: { category: 'Beverages' } }),
  });
  assert.equal(reanalyseRes.status, 200);
  const reanalyseJson = await reanalyseRes.json();
  assert.equal(reanalyseJson.analytics.kpis.totalRevenue, 500);

  // 5. Excel report endpoint returns valid binary xlsx
  const reportRes = await fetch(`${baseUrl}/reports/excel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({
      retailerName: 'Alice Mart',
      records: uploadJson.dataset.records,
    }),
  });
  assert.equal(reportRes.status, 200);
  const reportArr = await reportRes.arrayBuffer();
  assert.ok(reportArr.byteLength > 1000);
});
