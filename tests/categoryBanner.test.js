import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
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
const bannerFilePath = path.resolve(__dirname, '../src/components/home/CategoryStripBanner.tsx');
const cssFilePath = path.resolve(__dirname, '../src/index.css');

const { resolveStripBannerVariant, VERIFIED_SHOWCASE_ASSETS } = await import('../src/components/home/CategoryStripBanner.tsx');

test('resolveStripBannerVariant: maps keys, Vietnamese titles, and unaccented API slugs accurately', () => {
  assert.equal(resolveStripBannerVariant('phone'), 'phone');
  assert.equal(resolveStripBannerVariant('dien-thoai-di-dong'), 'phone');
  assert.equal(resolveStripBannerVariant('Điện thoại di động'), 'phone');

  assert.equal(resolveStripBannerVariant('laptop'), 'laptop');
  assert.equal(resolveStripBannerVariant('laptop-pc'), 'laptop');
  assert.equal(resolveStripBannerVariant('Laptop & MacBook'), 'laptop');

  assert.equal(resolveStripBannerVariant('tablet'), 'tablet');
  assert.equal(resolveStripBannerVariant('may-tinh-bang'), 'tablet');
  assert.equal(resolveStripBannerVariant('Máy tính bảng'), 'tablet');

  assert.equal(resolveStripBannerVariant('monitor'), 'monitor');
  assert.equal(resolveStripBannerVariant('man-hinh-pc'), 'monitor');
  assert.equal(resolveStripBannerVariant('Màn hình & PC'), 'monitor');

  assert.equal(resolveStripBannerVariant('gaming'), 'gaming');
  assert.equal(resolveStripBannerVariant('gaming-gear'), 'gaming');
  assert.equal(resolveStripBannerVariant('Gaming Gear'), 'gaming');

  assert.equal(resolveStripBannerVariant('accessory'), 'accessory');
  assert.equal(resolveStripBannerVariant('phu-kien-am-thanh'), 'accessory');
  assert.equal(resolveStripBannerVariant('Phụ kiện & Âm thanh'), 'accessory');

  assert.equal(resolveStripBannerVariant('watch'), 'watch');
  assert.equal(resolveStripBannerVariant('dong-ho-thong-minh'), 'watch');
  assert.equal(resolveStripBannerVariant('Đồng hồ thông minh'), 'watch');

  assert.equal(resolveStripBannerVariant('unknown-category'), 'default');
  assert.equal(resolveStripBannerVariant(''), 'default');
});

test('CategoryStripBanner design system: uses solid Tet colors with zero gradients or inner product frames', () => {
  const bannerSource = readFileSync(bannerFilePath, 'utf8');
  assert.equal(bannerSource.includes('techora-cat-strip-stage'), false, 'Products should sit directly on banner without boxed stage');
  assert.equal(bannerSource.includes('CategoryPatternLayer'), false, 'Legacy AI vector pattern layer must stay removed');
  assert.equal(/<svg/i.test(bannerSource), false, 'CategoryStripBanner.tsx must not contain decorative SVG motifs');
  assert.equal(/gradient/i.test(bannerSource), false, 'CategoryStripBanner.tsx must not use gradients');

  const cssSource = readFileSync(cssFilePath, 'utf8');
  const stripSectionStart = cssSource.indexOf('.techora-cat-strip {');
  assert.ok(stripSectionStart !== -1, 'Missing .techora-cat-strip token section in src/index.css');
  const stripCss = cssSource.slice(stripSectionStart);

  assert.equal(
    /linear-gradient|radial-gradient|conic-gradient/i.test(stripCss),
    false,
    'Category strip CSS must use solid colors only (zero gradients)'
  );

  for (const variant of ['phone', 'laptop', 'tablet', 'accessory', 'watch', 'monitor', 'gaming']) {
    assert.ok(
      stripCss.includes(`[data-banner-variant="${variant}"]`),
      `Missing solid Tet token block for variant "${variant}"`
    );
  }
});

test('CategoryStripBanner showcase fallback assets all exist on disk in public/', () => {
  const entries = Object.entries(VERIFIED_SHOWCASE_ASSETS);
  assert.ok(entries.length >= 12, 'Expected verified showcase fallback assets across categories');
  for (const [productId, relUrl] of entries) {
    const absPath = path.resolve(__dirname, '../public', relUrl.replace(/^\//, ''));
    assert.ok(
      existsSync(absPath),
      `Missing showcase fallback asset for product ${productId}: ${absPath}`
    );
  }
});
