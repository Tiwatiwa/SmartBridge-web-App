import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp
} from "firebase/firestore";
import { getStorage } from "firebase/storage";
import config from "../../firebase-applet-config.json";

export const ADMIN_UID = "aKffOjuqNuhfG9JNrYV9sAgVaGs2";

// Initialize Firebase with the auto-provisioned configuration
const firebaseConfig = {
  apiKey: config.apiKey,
  authDomain: config.authDomain,
  projectId: config.projectId,
  storageBucket: config.storageBucket,
  messagingSenderId: config.messagingSenderId,
  appId: config.appId
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app, config.firestoreDatabaseId);
export const storage = getStorage(app);

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write"
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

export interface SyncUserInput {
  uid: string;
  email: string;
  name: string;
  role: string;
  location: string;
  businessName?: string;
  category?: string;
  description?: string;
  isFarmer?: boolean;
}

export async function syncUserProfileToFirestore(user: SyncUserInput): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== user.uid) return;

  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/info`;

  let hasPublic = false;
  let hasPrivate = false;

  try {
    const [pubSnap, privSnap] = await Promise.all([
      getDoc(doc(db, "users", user.uid)),
      getDoc(doc(db, "users", user.uid, "private", "info"))
    ]);
    hasPublic = pubSnap.exists();
    hasPrivate = privSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (hasPublic && hasPrivate) return;

  const safeRole =
    user.uid === ADMIN_UID && user.role === "admin"
      ? "admin"
      : user.role === "trader"
      ? "trader"
      : "customer";

  const batch = writeBatch(db);

  if (!hasPublic) {
    const publicPayload: Record<string, unknown> = {
      uid: user.uid,
      name: (user.name || user.email.split("@")[0] || "SmartBridge User").slice(0, 120),
      role: safeRole,
      location: (user.location || "Lusaka").slice(0, 80),
      createdAt: serverTimestamp()
    };
    if (safeRole === "trader") {
      if (user.businessName) publicPayload.businessName = user.businessName.slice(0, 140);
      if (user.category) publicPayload.category = user.category.slice(0, 80);
      if (user.description) publicPayload.description = user.description.slice(0, 600);
      if (typeof user.isFarmer === "boolean") publicPayload.isFarmer = user.isFarmer;
    }
    batch.set(doc(db, "users", user.uid), publicPayload);
  }

  if (!hasPrivate) {
    batch.set(doc(db, "users", user.uid, "private", "info"), {
      uid: user.uid,
      email: user.email.slice(0, 200),
      createdAt: serverTimestamp()
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, hasPublic ? privatePath : userPath);
  }
}

export async function syncFileToFirestore(file: {
  id: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  filePath: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const safeFileId = file.id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
  const path = `files/${safeFileId}`;

  try {
    await setDoc(doc(db, "files", safeFileId), {
      userId: uid,
      fileName: (file.fileName || "untitled").slice(0, 200),
      fileSize: Math.max(0, Number(file.fileSize) || 0),
      fileType: (file.fileType || "application/octet-stream").slice(0, 120),
      filePath: (file.filePath || "").slice(0, 1000) || "/uploads",
      createdAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFileFromFirestore(fileId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const safeFileId = fileId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
  const path = `files/${safeFileId}`;

  try {
    await deleteDoc(doc(db, "files", safeFileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
