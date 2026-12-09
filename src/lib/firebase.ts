import { initializeApp, getApps } from 'firebase/app';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore/lite';

// Firebase 웹 클라이언트 공개 설정 (보안은 Firestore Security Rules로 보호됩니다)
const firebaseConfig = {
  apiKey: 'AIzaSyAOWbW6wTbpjPsgs_xT8TwemGPyk7WMo3g',
  authDomain: 'hoduthread.firebaseapp.com',
  projectId: 'hoduthread',
  storageBucket: 'hoduthread.firebasestorage.app',
  messagingSenderId: '215075980750',
  appId: '1:215075980750:web:ad04cb8a388e778032579f',
  measurementId: 'G-RLRNZW8V5R',
};

let dbInstance: Firestore | null = null;

function getDb(): Firestore {
  if (!dbInstance) {
    const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    dbInstance = getFirestore(app);
  }
  return dbInstance;
}

function getKstDateKey(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

async function incrementSiteStat(db: Firestore, docId: string): Promise<void> {
  const ref = doc(db, 'site_stats', docId);
  try {
    await updateDoc(ref, { count: increment(1) });
  } catch {
    try {
      await setDoc(ref, { count: 1 });
    } catch {
      // 동시 생성 경합 시 한 번 더 증가 시도
      await updateDoc(ref, { count: increment(1) });
    }
  }
}

export async function trackAndGetSiteVisits(): Promise<{ today: number; total: number }> {
  const db = getDb();
  const todayKey = getKstDateKey();
  const dailyDocId = `daily_${todayKey}`;
  const sessionKey = `hoduthread_visit_${todayKey}`;

  let shouldIncrement = false;
  try {
    if (!sessionStorage.getItem(sessionKey)) {
      sessionStorage.setItem(sessionKey, '1');
      shouldIncrement = true;
    }
  } catch {
    // sessionStorage 차단 환경에서는 읽기만 수행
  }

  if (shouldIncrement) {
    await Promise.allSettled([
      incrementSiteStat(db, 'total'),
      incrementSiteStat(db, dailyDocId),
    ]);
  }

  const [totalSnap, dailySnap] = await Promise.all([
    getDoc(doc(db, 'site_stats', 'total')),
    getDoc(doc(db, 'site_stats', dailyDocId)),
  ]);

  return {
    total: Number(totalSnap.data()?.count ?? 0),
    today: Number(dailySnap.data()?.count ?? 0),
  };
}

async function incrementPostField(
  db: Firestore,
  postId: string,
  field: 'views' | 'likes'
): Promise<void> {
  const ref = doc(db, 'post_stats', postId);
  try {
    await updateDoc(ref, { [field]: increment(1) });
  } catch {
    const initial = field === 'views' ? { views: 1, likes: 0 } : { views: 0, likes: 1 };
    try {
      await setDoc(ref, initial);
    } catch {
      await updateDoc(ref, { [field]: increment(1) });
    }
  }
}

export async function trackAndGetPostStats(
  postId: string
): Promise<{ views: number; likes: number }> {
  const db = getDb();
  const sessionKey = `hoduthread_viewed_${postId}`;

  let shouldIncrement = false;
  try {
    if (!sessionStorage.getItem(sessionKey)) {
      sessionStorage.setItem(sessionKey, '1');
      shouldIncrement = true;
    }
  } catch {
    // ignore
  }

  if (shouldIncrement) {
    await incrementPostField(db, postId, 'views').catch(() => {});
  }

  const snap = await getDoc(doc(db, 'post_stats', postId));
  return {
    views: Number(snap.data()?.views ?? 0),
    likes: Number(snap.data()?.likes ?? 0),
  };
}

export function hasLikedPost(postId: string): boolean {
  try {
    return localStorage.getItem(`hoduthread_liked_${postId}`) === '1';
  } catch {
    return false;
  }
}

export async function likePost(postId: string): Promise<number> {
  const db = getDb();
  await incrementPostField(db, postId, 'likes');
  try {
    localStorage.setItem(`hoduthread_liked_${postId}`, '1');
  } catch {
    // ignore
  }
  const snap = await getDoc(doc(db, 'post_stats', postId));
  return Number(snap.data()?.likes ?? 1);
}

export interface CommentItem {
  id: string;
  postId: string;
  author: string;
  content: string;
  createdAt: Date;
}

export async function fetchComments(postId: string): Promise<CommentItem[]> {
  const db = getDb();
  // 단일 필드 인덱스만 사용하도록 where만 조회 후 클라이언트 정렬
  const q = query(collection(db, 'comments'), where('postId', '==', postId));
  const snap = await getDocs(q);

  const items: CommentItem[] = snap.docs.map((d) => {
    const data = d.data();
    const ts = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date();
    return {
      id: d.id,
      postId: String(data.postId ?? postId),
      author: String(data.author ?? '익명'),
      content: String(data.content ?? ''),
      createdAt: ts,
    };
  });

  return items.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}

export async function fetchRecentComments(maxCount = 5): Promise<CommentItem[]> {
  const db = getDb();
  // 단일 필드(createdAt) 자동 인덱스 사용
  const q = query(
    collection(db, 'comments'),
    orderBy('createdAt', 'desc'),
    limit(maxCount)
  );
  const snap = await getDocs(q);

  return snap.docs.map((d) => {
    const data = d.data();
    const ts = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date();
    return {
      id: d.id,
      postId: String(data.postId ?? ''),
      author: String(data.author ?? '익명'),
      content: String(data.content ?? ''),
      createdAt: ts,
    };
  });
}

const COOLDOWN_MS = 15_000;

export async function postComment(
  postId: string,
  author: string,
  content: string
): Promise<void> {
  const cleanAuthor = author.trim();
  const cleanContent = content.trim();

  if (cleanAuthor.length < 1 || cleanAuthor.length > 20) {
    throw new Error('닉네임은 1~20자 이내로 입력해 주세요.');
  }
  if (cleanContent.length < 1 || cleanContent.length > 500) {
    throw new Error('댓글 내용은 1~500자 이내로 입력해 주세요.');
  }

  try {
    const lastSent = Number(sessionStorage.getItem('hoduthread_last_comment_at') ?? 0);
    const diff = Date.now() - lastSent;
    if (lastSent > 0 && diff < COOLDOWN_MS) {
      const waitSec = Math.ceil((COOLDOWN_MS - diff) / 1000);
      throw new Error(`잠시 후(${waitSec}초 뒤) 다시 작성해 주세요.`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('잠시 후')) {
      throw err;
    }
  }

  const db = getDb();
  await addDoc(collection(db, 'comments'), {
    postId,
    author: cleanAuthor,
    content: cleanContent,
    createdAt: serverTimestamp(),
  });

  try {
    sessionStorage.setItem('hoduthread_last_comment_at', String(Date.now()));
    localStorage.setItem('hoduthread_comment_author', cleanAuthor);
  } catch {
    // ignore
  }
}
