import { getKstDateKey } from '../utils/knitting';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { initializeApp, getApps } from 'firebase/app';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  runTransaction,
  startAfter,
  writeBatch,
  type QueryDocumentSnapshot,
  getDocs,
  getFirestore,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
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

// 개발 서버와 로컬 미리보기에서는 운영 데이터에 접근하지 않는다.
export const isLive = import.meta.env.PROD && location.origin === 'https://hoduthread.github.io';

let dbInstance: Firestore | null = null;

function getDb(): Firestore {
  if (!isLive) throw new Error('운영 사이트에서만 사용할 수 있습니다.');
  if (!dbInstance) {
    const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    const siteKey = import.meta.env.PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY;
    if (siteKey) {
      initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
    dbInstance = getFirestore(app);
  }
  return dbInstance;
}

function shouldCount(key: string) {
  try {
    return !sessionStorage.getItem(key);
  } catch {
    return false;
  }
}

function markCounted(key: string) {
  try {
    sessionStorage.setItem(key, '1');
  } catch {
    // 저장소를 사용할 수 없는 환경에서도 조회 결과는 표시한다.
  }
}

export async function trackAndGetSiteVisits() {
  const db = getDb();
  const today = getKstDateKey();
  const key = `hoduthread_visit_${today}`;
  const totalRef = doc(db, 'site_stats', 'total');
  const dailyRef = doc(db, 'site_stats', `daily_${today}`);

  if (shouldCount(key)) {
    // 둘 중 하나만 증가하는 경우를 막고 성공한 경우에만 세션에 기록한다.
    const batch = writeBatch(db);
    batch.set(totalRef, { count: increment(1) }, { merge: true });
    batch.set(dailyRef, { count: increment(1) }, { merge: true });
    try {
      await batch.commit();
      markCounted(key);
    } catch {
      // 쓰기 실패 시 기존 값을 읽고 다음 방문에 다시 시도한다.
    }
  }

  const [totalSnap, dailySnap] = await Promise.all([getDoc(totalRef), getDoc(dailyRef)]);
  return {
    total: Number(totalSnap.data()?.count ?? 0),
    today: Number(dailySnap.data()?.count ?? 0),
  };
}

// 커밋이 끝난 후 다시 읽지 않아도 응원 성공 여부와 새 수치를 알 수 있다.
function incrementPostField(postId: string, field: 'views' | 'likes') {
  const db = getDb();
  const ref = doc(db, 'post_stats', postId);
  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(ref);
    const values = {
      views: Number(snap.data()?.views ?? 0),
      likes: Number(snap.data()?.likes ?? 0),
    };
    values[field]++;
    transaction.set(ref, values);
    return values;
  });
}

export async function trackAndGetPostStats(postId: string) {
  const key = `hoduthread_viewed_${postId}`;
  if (shouldCount(key)) {
    try {
      const stats = await incrementPostField(postId, 'views');
      markCounted(key);
      return stats;
    } catch {
      // 다음 방문에서 다시 시도한다.
    }
  }
  const snap = await getDoc(doc(getDb(), 'post_stats', postId));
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
  const { likes } = await incrementPostField(postId, 'likes');
  try {
    localStorage.setItem(`hoduthread_liked_${postId}`, '1');
  } catch {
    // ignore
  }
  return likes;
}

export interface CommentItem {
  id: string;
  postId: string;
  author: string;
  content: string;
  createdAt: Date;
}

const PAGE_SIZE = 20;

export interface CommentCursor {
  last: QueryDocumentSnapshot;
  byDate: boolean;
}

function toComment(snapshot: QueryDocumentSnapshot): CommentItem {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    postId: String(data.postId ?? ''),
    author: String(data.author ?? '익명'),
    content: String(data.content ?? ''),
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(),
  };
}

export async function fetchComments(postId: string, cursor?: CommentCursor) {
  const comments = collection(getDb(), 'comments');
  const readPage = (byDate: boolean) => getDocs(query(
    comments,
    where('postId', '==', postId),
    ...(byDate ? [orderBy('createdAt', 'desc')] : []),
    ...(cursor ? [startAfter(cursor.last)] : []),
    limit(PAGE_SIZE + 1)
  ));

  let byDate = cursor?.byDate ?? true;
  const snap = await readPage(byDate).catch((error) => {
    // 기존 사이트에서 복합 인덱스가 준비될 때까지 단일 필드로 페이지를 읽는다.
    if (cursor || error.code !== 'failed-precondition') throw error;
    byDate = false;
    return readPage(false);
  });
  const page = snap.docs.slice(0, PAGE_SIZE);
  return {
    items: page.map(toComment),
    next: snap.size > PAGE_SIZE ? { last: page[page.length - 1], byDate } : undefined,
  };
}

export async function fetchRecentComments(maxCount = 5): Promise<CommentItem[]> {
  const snap = await getDocs(query(
    collection(getDb(), 'comments'), orderBy('createdAt', 'desc'), limit(maxCount)
  ));
  return snap.docs.map(toComment);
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
