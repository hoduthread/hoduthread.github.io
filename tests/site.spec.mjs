import { test, expect } from '@playwright/test';

const vest = '/projects/2026-12-collie-and-friends-vest/';
test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', (route) => new URL(route.request().url()).origin === baseURL
    ? route.continue() : route.abort());
});

test('미리보기에서 운영 DB로 요청하지 않는다', async ({ page }) => {
  const requests = [];
  page.on('request', (request) => {
    if (request.url().includes('googleapis.com')) requests.push(request.url());
  });
  await page.goto('/');
  await expect(page.locator('#recent-comments-section')).toBeHidden();
  await page.goto(vest);
  await expect(page.locator('#comment-notice')).toContainText('미리보기');
  await expect(page.locator('#comment-submit-btn')).toBeDisabled();
  await expect(page.locator('#post-like-btn')).toBeDisabled();
  await expect(page.locator('.prose-knitting strong').first()).toHaveText('3배색');
  expect(requests).toEqual([]);
});

test('스크립트가 로드되지 않아도 댓글을 주소로 전송하지 않는다', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  await page.route('https://**/*', (r) => r.abort());
  await page.goto(vest);
  await expect(page.locator('#comment-author')).toBeDisabled();
  await expect(page.locator('#comment-content')).toBeDisabled();
  await expect(page.locator('#comment-submit-btn')).toBeDisabled();
  await page.close();
});

test('진행 중 링크에서 필터를 초기화하고 새로고침해도 전체가 보인다', async ({ page }) => {
  await page.goto('/projects/?status=wip&source=home');
  await page.locator('#reset-filters').click();
  expect(new URL(page.url()).search).toBe('?source=home');
  await page.reload();
  await expect(page.locator('[data-filter-status="all"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-project-card][data-status="completed"]').first()).toBeVisible();
});

test('콜리 베스트는 11일 뜨기 완료, 13일 최종 완성으로 구분된다', async ({ page }) => {
  await page.goto('/calendar/');
  const logs = await page.locator('#knitting-calendar-app').evaluate(
    (app, path) => JSON.parse(app.dataset.events).filter((e) => e.url + '/' === path), vest);
  expect(logs.find((e) => e.date === '2026-12-11')).toMatchObject({ kind: 'worklog', progress: 100 });
  expect(logs.filter((e) => e.kind === 'completed').map((e) => e.date)).toEqual(['2026-12-13']);
  await page.locator('#cal-next-btn').click();
  await expect(page.locator('#cal-grid button')).not.toHaveCount(0);
});

test('프레첼 스와치의 이전 주소와 댓글은 작품 로그로 이어진다', async ({ page }) => {
  const diarySlug = '2026-12-31-pretzel-sweater-swatch';
  const project = '/projects/2026-12-pretzel-sweater';
  await page.goto(`/diary/${diarySlug}/`);
  await page.waitForURL(`**${project}/`);
  await expect(page.locator('[data-post-id]')).toHaveAttribute('data-post-id', `diary__${diarySlug}`);
  await page.goto('/diary/');
  await expect(page.locator(`a[href*="${diarySlug}"]`)).toHaveCount(0);
  await page.goto('/calendar/');
  const logs = await page.locator('#knitting-calendar-app').evaluate(
    (app, path) => JSON.parse(app.dataset.events).filter((e) => e.url === path && e.date === '2026-12-31'),
    project
  );
  expect(logs).toMatchObject([
    { kind: 'worklog', title: expect.stringContaining('스와치') },
    { kind: 'worklog', title: expect.stringContaining('캐스트온'), detail: expect.stringContaining('4단') },
  ]);
});

test('정적 빌드 이후에도 홈과 소개의 D+가 한국 날짜를 따라간다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-23T15:00:01Z'));
  for (const path of ['/', '/about/']) {
    await page.goto(path);
    await expect(page.locator('[data-day-start]')).toHaveText(['D+48', 'D+34']);
  }
});

test('모바일에서 최신 스레드로 이동하고 결산 사진을 키보드로 확대한다', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/projects/2026-12-lulu-slipover/');
  await page.getByRole('link', { name: '최신 기록으로' }).click();
  await expect(page.locator('#latest-log')).toBeInViewport({ ratio: 0.9 });
  const photo = page.getByRole('button', { name: /12월 23일 일간 뜨개 결산/ });
  await photo.press('Enter');
  const dialog = page.getByRole('dialog', { name: '사진 크게 보기' });
  await expect(dialog).toContainText('44단 · 7시간 49분');
  await expect.poll(() => dialog.locator('img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(photo).toBeFocused();
});
