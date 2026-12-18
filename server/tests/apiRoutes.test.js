import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { createApp } from '../src/index.js';
import { connectDatabase } from '../src/config/db.js';
import { resetInMemoryStoreForTests } from '../src/services/dataStore.js';
import { User, Retailer, Dataset, SalesRecord, ChatHistory } from '../src/models/index.js';

function createTestServer() {
  resetInMemoryStoreForTests();
  const app = createApp();
  return app.listen(0);
}

test('Mongoose schemas validate User, Retailer, Dataset, SalesRecord, and ChatHistory models', () => {
  const userDoc = new User({
    name: 'Test Owner',
    email: 'OWNER@TEST.COM',
    storeName: 'Test Shop',
    passwordHash: '$2a$12$hashedvalueplaceholder123456789012345678901234567890',
  });
  assert.equal(userDoc.validateSync(), undefined);
  assert.equal(userDoc.email, 'owner@test.com');

  const retDoc = new Retailer({
    retailerId: 'ret-1',
    shopName: 'Main Shop',
    ownerId: userDoc._id.toString(),
  });
  assert.equal(retDoc.validateSync(), undefined);

  const dsDoc = new Dataset({
    datasetId: 'ds-1',
    userId: userDoc._id.toString(),
    retailerId: 'ret-1',
    originalFilename: 'sales.xlsx',
    fileName: 'sales.xlsx',
    storeName: 'Main Shop',
  });
  assert.equal(dsDoc.validateSync(), undefined);

  const recDoc = new SalesRecord({
    retailerId: 'ret-1',
    userId: userDoc._id.toString(),
    datasetId: 'ds-1',
    store: 'Main Shop',
    productName: 'Widget',
    item: 'Widget',
    sellingPrice: 20,
    quantitySold: 5,
    sold: 5,
    revenue: 100,
  });
  assert.equal(recDoc.validateSync(), undefined);

  const chatDoc = new ChatHistory({
    userId: userDoc._id.toString(),
    retailerId: 'ret-1',
    conversationId: 'chat-1',
    messages: [{ role: 'user', content: 'Total revenue?' }],
  });
  assert.equal(chatDoc.validateSync(), undefined);
});

test('Full-stack API enforces auth, retailer isolation, Excel/CSV upload, duplicate guard, multi-store comparison, AI chat history, PDF/Excel reports, and logout', async (t) => {
  const server = createTestServer();
  t.after(() => server.close());

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  // 0. Health endpoint reports status clearly
  const healthRes = await fetch(`${baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.status, 'ok');
  assert.equal(typeof healthJson.mongoConnected, 'boolean');
  assert.equal(typeof healthJson.aiConfigured, 'boolean');

  // 1. Protected routes reject unauthenticated requests (even with spoofed x-retailer-id)
  const unauthUploads = await fetch(`${baseUrl}/uploads`, {
    headers: { 'x-retailer-id': 'spoofed-retailer-999' },
  });
  assert.equal(unauthUploads.status, 401);

  const unauthRetailers = await fetch(`${baseUrl}/retailers`);
  assert.equal(unauthRetailers.status, 401);

  const unauthMe = await fetch(`${baseUrl}/auth/me`);
  assert.equal(unauthMe.status, 401);

  // 2. Register two distinct users (Alice & Bob)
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
  const regAJson = await regA.json();
  const tokenA = regAJson.token;
  const aliceRetailer1 = regAJson.retailer.retailerId;
  assert.ok(aliceRetailer1);

  // Duplicate email rejected with 409
  const dupReg = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Alice Dup',
      storeName: 'Alice Dup Mart',
      email: 'alice@mart.test',
      password: 'password123',
    }),
  });
  assert.equal(dupReg.status, 409);

  // Invalid login rejected with 401
  const badLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@mart.test', password: 'wrongpassword' }),
  });
  assert.equal(badLogin.status, 401);

  // Valid login succeeds and returns retailers
  const goodLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@mart.test', password: 'password123' }),
  });
  assert.equal(goodLogin.status, 200);
  const goodLoginJson = await goodLogin.json();
  assert.equal(goodLoginJson.user.email, 'alice@mart.test');
  assert.equal(goodLoginJson.user.passwordHash, undefined);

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
  const regBJson = await regB.json();
  const tokenB = regBJson.token;
  const bobRetailerId = regBJson.retailer.retailerId;

  // Alice creates a second authorized store
  const addStoreRes = await fetch(`${baseUrl}/retailers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ shopName: 'Alice West Branch', shopInfo: { city: 'Austin' } }),
  });
  assert.equal(addStoreRes.status, 201);
  const aliceRetailer2 = (await addStoreRes.json()).retailer.retailerId;

  // 3. Invalid file extension rejected with 400
  const badForm = new FormData();
  badForm.append('file', new Blob(['hello world'], { type: 'text/plain' }), 'notes.txt');
  const badUploadRes = await fetch(`${baseUrl}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: badForm,
  });
  assert.equal(badUploadRes.status, 400);

  // 4. Preview & upload workbook for Alice Store 1 (with non-standard headers)
  const ws = XLSX.utils.aoa_to_sheet([
    ['Item Title', 'Dept', 'Sell Rate', 'Cost', 'Units', 'Stock Left', 'Date'],
    ['Espresso Maker 1L', 'Kitchen', 200, 110, 5, 4, '2026-11-05'],
    ['Coffee Beans 500g', 'Beverages', 25, 10, 20, 40, '2026-12-06'],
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
  uploadForm.append('retailerId', aliceRetailer1);
  uploadForm.append('storeName', 'Alice Mart');
  uploadForm.append('columnMapping', JSON.stringify(customMapping));

  const uploadRes = await fetch(`${baseUrl}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: uploadForm,
  });
  assert.equal(uploadRes.status, 201);
  const uploadJson = await uploadRes.json();
  assert.equal(uploadJson.analytics.kpis.totalRevenue, 1500);
  assert.equal(uploadJson.analytics.kpis.grossProfit, 750);
  const datasetId1 = uploadJson.dataset.datasetId;

  // Duplicate upload of same file blocked with 409
  const dupUploadForm = new FormData();
  dupUploadForm.append(
    'file',
    new Blob([xlsxBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'alice_sales.xlsx'
  );
  dupUploadForm.append('retailerId', aliceRetailer1);
  const dupUploadRes = await fetch(`${baseUrl}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: dupUploadForm,
  });
  assert.equal(dupUploadRes.status, 409);

  // Upload CSV to Alice Store 2 for multi-store comparison
  const csv2 = [
    'Product Name,Category,Selling Price,Purchase Price,Quantity Sold,Remaining Stock,Date',
    'Coffee Beans 500g,beverages,22,10,15,30,2026-12-07',
  ].join('\n');
  const csvForm = new FormData();
  csvForm.append('file', new Blob([csv2], { type: 'text/csv' }), 'west_branch.csv');
  csvForm.append('retailerId', aliceRetailer2);
  csvForm.append('storeName', 'Alice West Branch');
  const csvUploadRes = await fetch(`${baseUrl}/uploads`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: csvForm,
  });
  assert.equal(csvUploadRes.status, 201);

  // 5. Strict isolation: Bob cannot see, access, compare, or delete Alice's datasets/retailers
  const bobListRes = await fetch(`${baseUrl}/uploads`, {
    headers: { Authorization: `Bearer ${tokenB}`, 'x-retailer-id': aliceRetailer1 },
  });
  assert.equal(bobListRes.status, 403);

  const bobCleanListRes = await fetch(`${baseUrl}/uploads`, {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  const bobCleanList = await bobCleanListRes.json();
  assert.equal(bobCleanList.datasets.length, 0);

  const bobDeleteRes = await fetch(`${baseUrl}/uploads/${datasetId1}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(bobDeleteRes.status, 404);

  const bobCompareRes = await fetch(`${baseUrl}/analytics/compare-stores`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
    body: JSON.stringify({ retailerIds: [bobRetailerId, aliceRetailer1] }),
  });
  assert.equal(bobCompareRes.status, 403);

  // 6. Alice can compare her two authorized stores + unit-matched price comparison
  const aliceCompareRes = await fetch(`${baseUrl}/analytics/compare-stores`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ retailerIds: [aliceRetailer1, aliceRetailer2] }),
  });
  assert.equal(aliceCompareRes.status, 200);
  const compareJson = await aliceCompareRes.json();
  assert.equal(compareJson.stores.length, 2);
  assert.equal(compareJson.priceComparison.length, 1);
  assert.equal(compareJson.priceComparison[0].item, 'Coffee Beans 500g');
  assert.equal(compareJson.priceComparison[0].lowestPrice, 22);
  assert.equal(compareJson.priceComparison[0].highestPrice, 25);
  assert.equal(compareJson.priceComparison[0].spread, 3);

  // 7. Reanalyse with date & category filters
  const reanalyseRes = await fetch(`${baseUrl}/uploads/${datasetId1}/reanalyse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ filters: { category: 'Beverages', startDate: '2026-12-01' } }),
  });
  assert.equal(reanalyseRes.status, 200);
  const reanalyseJson = await reanalyseRes.json();
  assert.equal(reanalyseJson.analytics.kpis.totalRevenue, 500);

  // 8. Dedicated analytics endpoints
  const dashRes = await fetch(`${baseUrl}/analytics/dashboard?datasetId=${datasetId1}`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(dashRes.status, 200);

  const profitRes = await fetch(`${baseUrl}/analytics/profit?datasetId=${datasetId1}`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(profitRes.status, 200);
  assert.equal((await profitRes.json()).grossProfit, 750);

  // 9. AI chat uses backend verified data and saves persistent ChatHistory
  const chatRes = await fetch(`${baseUrl}/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({
      question: 'What is my total revenue?',
      datasetId: datasetId1,
      retailerId: aliceRetailer1,
    }),
  });
  assert.equal(chatRes.status, 200);
  const chatJson = await chatRes.json();
  assert.match(chatJson.answer, /\$1,500\.00/);
  assert.ok(chatJson.conversationId);

  const historyRes = await fetch(`${baseUrl}/ai/history`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(historyRes.status, 200);
  const historyJson = await historyRes.json();
  assert.equal(historyJson.conversations.length, 1);

  // Bob cannot read Alice's conversation history
  const bobHistRes = await fetch(`${baseUrl}/ai/history/${chatJson.conversationId}`, {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(bobHistRes.status, 404);

  // 10. Excel AND PDF report generation work from saved datasetId
  const excelReportRes = await fetch(`${baseUrl}/reports/excel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ datasetId: datasetId1, retailerName: 'Alice Mart' }),
  });
  assert.equal(excelReportRes.status, 200);
  const excelArr = await excelReportRes.arrayBuffer();
  assert.ok(excelArr.byteLength > 1000);

  const pdfReportRes = await fetch(`${baseUrl}/reports/pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ datasetId: datasetId1, retailerName: 'Alice Mart' }),
  });
  assert.equal(pdfReportRes.status, 200);
  assert.equal(pdfReportRes.headers.get('content-type'), 'application/pdf');
  const pdfBuf = Buffer.from(await pdfReportRes.arrayBuffer());
  assert.equal(pdfBuf.subarray(0, 4).toString(), '%PDF');

  // 11. Dataset deletion works
  const delRes = await fetch(`${baseUrl}/uploads/${datasetId1}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(delRes.status, 200);
  const afterDel = await fetch(`${baseUrl}/uploads/${datasetId1}`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(afterDel.status, 404);

  // 12. Logout revokes JWT token immediately
  const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(logoutRes.status, 200);

  const afterLogoutMe = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(afterLogoutMe.status, 401);

  // 13. NoSQL injection operators stripped harmlessly
  const injectRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: { $ne: '' }, password: { $gt: '' } }),
  });
  assert.equal(injectRes.status, 400);
});

test('DEMO_MODE=false refuses silent fallback to in-memory storage when MongoDB is unavailable', async (t) => {
  const prevDemo = process.env.DEMO_MODE;
  const prevUri = process.env.MONGODB_URI;
  process.env.DEMO_MODE = 'false';
  delete process.env.MONGODB_URI;

  const server = createTestServer();
  t.after(() => {
    server.close();
    if (prevDemo === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = prevDemo;
    if (prevUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = prevUri;
  });

  // Startup connectDatabase MUST throw when DEMO_MODE=false and MONGODB_URI is missing
  await assert.rejects(() => connectDatabase(), /MONGODB_URI is required when DEMO_MODE=false/);

  // Runtime request MUST return 503 instead of silently writing to memory
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const health = await (await fetch(`${baseUrl}/health`)).json();
  assert.equal(health.demoMode, false);
  assert.equal(health.database.mode, 'unavailable');

  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'No Fallback User',
      storeName: 'Strict Prod Store',
      email: 'strict@prod.test',
      password: 'Password123!',
    }),
  });
  assert.equal(regRes.status, 503);
  const regJson = await regRes.json();
  assert.match(regJson.error, /Database unavailable/i);
});
