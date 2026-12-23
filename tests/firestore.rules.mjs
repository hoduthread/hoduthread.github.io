import { after, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocsFromServer as getDocs, increment, limit, orderBy,
  query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'demo-knitting-log',
  firestore: {
    host: '127.0.0.1', port: 8180,
    rules: await readFile('firestore.rules', 'utf8'),
  },
});
after(() => env.cleanup());
await env.clearFirestore();
const db = env.unauthenticatedContext().firestore();
const postId = 'projects__2026-12-collie-and-friends-vest';

test('방문자 집계는 한 번에 1씩 증가하고 일괄 저장된다', async () => {
  const total = doc(db, 'site_stats/total');
  for (let i = 0; i < 2; i++) {
    const batch = writeBatch(db);
    for (const ref of [total, doc(db, 'site_stats/daily_2026-12-13')]) {
      batch.set(ref, { count: increment(1) }, { merge: true });
    }
    await assertSucceeds(batch.commit());
  }
  await assertSucceeds(getDoc(total));
  await assertFails(getDocs(collection(db, 'site_stats')));
  await assertFails(setDoc(doc(db, 'site_stats/other'), { count: 1 }));
  await assertFails(updateDoc(total, { count: increment(2) }));
});

test('글별 조회와 응원을 트랜잭션으로 집계한다', async () => {
  const ref = doc(db, 'post_stats', postId);
  for (const field of ['views', 'likes']) {
    await assertSucceeds(runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const stats = snap.data() ?? { views: 0, likes: 0 };
      stats[field]++;
      tx.set(ref, stats);
    }));
  }
  await assertFails(setDoc(ref, { views: 2, likes: 2 }));
  await assertFails(deleteDoc(ref));
});

test('비로그인 댓글 생성과 제한된 조회만 허용한다', async () => {
  const comments = collection(db, 'comments');
  const data = { postId, author: '호두', content: '안녕!', createdAt: serverTimestamp() };
  const ref = await assertSucceeds(addDoc(comments, data));
  await assertSucceeds(getDocs(query(comments, where('postId', '==', postId), orderBy('createdAt', 'desc'), limit(21))));
  await assertSucceeds(getDocs(query(comments, orderBy('createdAt', 'desc'), limit(5))));
  await assertFails(getDocs(comments));
  await assertFails(getDocs(query(comments, limit(22))));
  for (const invalid of [{ author: '  ' }, { content: '  ' }, { content: 'a'.repeat(501) },
    { postId: 'other' }, { extra: true }, { createdAt: new Date(0) }]) {
    await assertFails(addDoc(comments, { ...data, ...invalid }));
  }
  await assertFails(updateDoc(ref, { content: '수정' }));
  await assertFails(deleteDoc(ref));
});
