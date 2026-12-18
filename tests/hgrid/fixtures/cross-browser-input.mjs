import assert from 'node:assert/strict';

export const browserEngine = process.env.HGRID_BROWSER ?? 'chromium';

export async function wheelBy(page, dy, step = 120) {
  for (let remaining = Math.abs(dy); remaining > 0; remaining -= step) {
    await page.mouse.wheel(0, Math.sign(dy) * Math.min(remaining, step));
  }
}

export async function dragByMouse(page, source, target, position) {
  // WebKit can miss the native Header drop during a stepped move.
  if (browserEngine === 'webkit') {
    await source.dragTo(target, {targetPosition: position});
    return;
  }
  await source.scrollIntoViewIfNeeded();
  await target.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  assert.ok(from && to, 'Drag source and target must be visible');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  try {
    await page.mouse.move(to.x + position.x, to.y + position.y, {steps: 8});
  } finally {
    await page.mouse.up();
  }
}
