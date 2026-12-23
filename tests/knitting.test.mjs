import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completionLogIndex, getKnittingDays, resolveWorkLogDate,
} from '../src/utils/knitting.ts';

test('시작일이 1일 차이고 한국 자정에 날짜가 바뀐다', () => {
  assert.equal(getKnittingDays('2026-11-21', new Date('2026-11-21T14:59:59Z')), 1);
  assert.equal(getKnittingDays('2026-11-21', new Date('2026-11-21T15:00:00Z')), 2);
});

test('연말에 시작한 작품의 1월 기록은 이듬해에 속한다', () => {
  assert.equal(resolveWorkLogDate('01.01', new Date('2026-12-31')), '2027-01-01');
});

test('진행률이 100%여도 최종 완성일만 한 번 표시한다', () => {
  const logs = [
    { date: '2026-12-11', progress: 100 },
    { date: '2026-12-13', progress: 100 },
    { date: '2026-12-13', progress: 100 },
  ];
  assert.equal(completionLogIndex('completed', new Date('2026-12-13'), logs), 2);
  assert.equal(completionLogIndex('completed', new Date('2026-12-14'), logs), -1);
  assert.equal(completionLogIndex('completed', undefined, logs), 0);
  assert.equal(completionLogIndex('wip', undefined, logs), -1);
});
