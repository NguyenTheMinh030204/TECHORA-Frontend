import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import ts from 'typescript';

registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && (url.endsWith('.ts') || url.endsWith('.tsx'))) {
      const filePath = fileURLToPath(url);
      const source = readFileSync(filePath, 'utf8');
      const { outputText } = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      });
      return {
        format: 'module',
        shortCircuit: true,
        source: outputText,
      };
    }
    return nextLoad(url, context);
  },
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const categoryUtilsUrl = new URL('../src/utils/categoryUtils.ts', import.meta.url).href;
const {
  buildPriceRangesFromProducts,
  extractCatalogFilterFacets,
  normalizeCpuFamilyLabel,
} = await import(categoryUtilsUrl);

const makeVariant = (overrides) => ({
  variantId: 1,
  productId: 1,
  sku: 'SKU-1',
  color: 'Đen',
  listPrice: 10000000,
  salePrice: 9000000,
  onHandQty: 10,
  reservedQty: 0,
  availableQty: 10,
  imageUrl: '',
  ...overrides,
});

test('buildPriceRangesFromProducts omits empty brackets and covers min-max continuously', () => {
  // Trường hợp thưa: 8.49tr và 40.99tr -> chỉ sinh 2 khoảng có dữ liệu, không tạo khoảng rỗng ở giữa
  const sparsePhones = [
    { productId: 1, brandName: 'Xiaomi', variants: [makeVariant({ salePrice: 8490000, listPrice: 9490000 })] },
    { productId: 2, brandName: 'Apple', variants: [makeVariant({ salePrice: 40990000, listPrice: 42990000 })] },
  ];
  const sparseRanges = buildPriceRangesFromProducts(sparsePhones);
  assert.deepEqual(
    sparseRanges.map((r) => r.label),
    ['Dưới 10 triệu', 'Trên 10 triệu']
  );

  // Trường hợp đủ phân khúc: sinh đầy đủ các khoảng giá liên tục
  const fullPhones = [
    ...sparsePhones,
    { productId: 3, brandName: 'Samsung', variants: [makeVariant({ salePrice: 12000000 })] },
    { productId: 4, brandName: 'Apple', variants: [makeVariant({ salePrice: 18000000 })] },
    { productId: 5, brandName: 'Samsung', variants: [makeVariant({ salePrice: 25000000 })] },
    { productId: 6, brandName: 'Apple', variants: [makeVariant({ salePrice: 35000000 })] },
  ];
  const fullRanges = buildPriceRangesFromProducts(fullPhones);
  assert.equal(fullRanges[0].label, 'Dưới 10 triệu');
  assert.equal(fullRanges[fullRanges.length - 1].label, 'Trên 40 triệu');

  for (const r of fullRanges) {
    const matched = fullPhones.some((p) => p.variants.some((v) => v.salePrice >= r.min && v.salePrice <= r.max));
    assert.equal(matched, true);
  }
});

test('extractCatalogFilterFacets extracts real DB attributes without fake options', () => {
  const watches = [
    {
      productId: 44,
      brandName: 'Apple',
      variants: [
        makeVariant({ salePrice: 9990000, listPrice: 11990000, connectionType: 'GPS', attributes: { sizeMm: '42mm' } }),
        makeVariant({ salePrice: 10990000, listPrice: 12990000, connectionType: 'GPS + LTE', attributes: { sizeMm: '46mm' } }),
      ],
    },
    {
      productId: 46,
      brandName: 'Garmin',
      variants: [
        makeVariant({ salePrice: 9490000, listPrice: 11690000, connectionType: 'GPS', attributes: { sizeMm: '46mm' } }),
      ],
    },
  ];

  const facets = extractCatalogFilterFacets(watches, {
    variantSchema: [
      { key: 'sizeMm', label: 'Kích thước mặt', storage: 'ATTRIBUTE', type: 'select', required: true },
      { key: 'connectionType', label: 'Chuẩn kết nối', storage: 'COLUMN', type: 'select', required: false },
    ],
  });

  assert.deepEqual(Array.from(facets.brandNames).sort(), ['apple', 'garmin']);
  assert.deepEqual(facets.sizes, ['42mm', '46mm']);
  assert.deepEqual(facets.connectionTypes, ['GPS', 'GPS + LTE']);
  assert.deepEqual(facets.rams, []);
  assert.deepEqual(facets.roms, []);
  assert.deepEqual(facets.discountTiers, [10]);
  assert.equal(facets.sizeLabel, 'Kích thước mặt');
});

test('normalizeCpuFamilyLabel differentiates Apple M4 and Apple M4 Pro cleanly', () => {
  assert.equal(normalizeCpuFamilyLabel('Apple M4 10 nhân'), 'Apple M4');
  assert.equal(normalizeCpuFamilyLabel('Apple M4 Pro 12 nhân'), 'Apple M4 Pro');
  assert.equal(normalizeCpuFamilyLabel('Intel Core Ultra 7 155H'), 'Intel Core Ultra 7');
  assert.equal(normalizeCpuFamilyLabel('Intel Core i5-1335U'), 'Intel Core i5');
  assert.equal(normalizeCpuFamilyLabel('AMD Ryzen 7 7435HS'), 'AMD Ryzen 7');
});

test('ProductListPage removes hardcoded fake filters (nhu cau, tra gop, ACCESSORY_CONNECTION_TYPES)', () => {
  const src = readFileSync(path.resolve(__dirname, '../src/pages/ProductListPage.tsx'), 'utf8');
  assert.equal(src.includes('Chọn theo nhu cầu'), false);
  assert.equal(src.includes('Hỗ trợ trả góp 0%'), false);
  assert.equal(src.includes('ACCESSORY_CONNECTION_TYPES'), false);
});
