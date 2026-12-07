import React, { Component, useCallback, useEffect, useMemo, useState } from "react";
import { collection, collectionGroup, getDocs, limit, query } from "firebase/firestore";
import { ADMIN_UID, db, handleFirestoreError, OperationType } from "../utils/firebase";
import {
  ShieldCheck,
  Users,
  Files,
  FolderOpen,
  Search,
  RefreshCw,
  Mail,
  Calendar,
  FileText,
  ExternalLink,
  AlertCircle,
  ChevronRight,
  LogIn
} from "lucide-react";

interface AdminFileRecord {
  id: string;
  userId: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  filePath: string;
  createdAt: Date | null;
}

interface AdminUserRecord {
  uid: string;
  name: string;
  email: string;
  role: string;
  location: string;
  createdAt: Date | null;
  files: AdminFileRecord[];
}

interface AdminDashboardProps {
  authReady: boolean;
  firebaseUid: string | null;
  onRequireReauth: () => void;
}

class AdminErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  declare props: { children: React.ReactNode };
  state: { hasError: boolean; message: string } = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || "Unexpected error in Admin Dashboard." };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="text-lg font-bold text-[#0b3b2b]">Admin View Error</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto break-words">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function toDateOrNull(value: any): Date | null {
  if (!value) return null;
  if (typeof value?.toDate === "function") {
    return value.toDate();
  }
  if (typeof value === "object" && typeof value.seconds === "number") {
    return new Date(value.seconds * 1000);
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function formatDate(d: Date | null): string {
  if (!d) return "Not recorded";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function AdminDashboardInner({ authReady, firebaseUid, onRequireReauth }: AdminDashboardProps) {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAdminDirectory = useCallback(async () => {
    if (!authReady) return;
    if (firebaseUid !== ADMIN_UID) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let usersSnap;
      try {
        usersSnap = await getDocs(query(collection(db, "users"), limit(200)));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, "users");
      }

      let privateSnap;
      try {
        privateSnap = await getDocs(query(collectionGroup(db, "private"), limit(200)));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, "private");
      }

      let filesSnap;
      try {
        filesSnap = await getDocs(query(collection(db, "files"), limit(500)));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, "files");
      }

      const privateByUid = new Map<string, { email?: string; createdAt?: Date | null }>();
      privateSnap.docs.forEach((docSnap) => {
        const data = docSnap.data() as any;
        const parentUid = docSnap.ref.parent.parent?.id || data.uid;
        if (!parentUid) return;
        const existing = privateByUid.get(parentUid);
        privateByUid.set(parentUid, {
          email: data.email || existing?.email,
          createdAt: toDateOrNull(data.createdAt) || existing?.createdAt || null
        });
      });

      const filesByUid = new Map<string, AdminFileRecord[]>();
      filesSnap.docs.forEach((docSnap) => {
        const data = docSnap.data() as any;
        const ownerId = data.userId || "unknown";
        const fileItem: AdminFileRecord = {
          id: docSnap.id,
          userId: ownerId,
          fileName: data.fileName || "Untitled file",
          fileSize: Number(data.fileSize) || 0,
          fileType: data.fileType || "application/octet-stream",
          filePath: data.filePath || "",
          createdAt: toDateOrNull(data.createdAt || data.uploadDate)
        };
        const list = filesByUid.get(ownerId) || [];
        list.push(fileItem);
        filesByUid.set(ownerId, list);
      });

      const userMap = new Map<string, AdminUserRecord>();

      usersSnap.docs.forEach((docSnap) => {
        const data = docSnap.data() as any;
        const uid = data.uid || docSnap.id;
        const priv = privateByUid.get(uid);
        const userFiles = (filesByUid.get(uid) || []).sort((a, b) => {
          const ta = a.createdAt ? a.createdAt.getTime() : 0;
          const tb = b.createdAt ? b.createdAt.getTime() : 0;
          return tb - ta;
        });

        userMap.set(uid, {
          uid,
          name: data.name || data.displayName || priv?.email?.split("@")[0] || "SmartBridge User",
          email: priv?.email || data.email || "No email on record",
          role: uid === ADMIN_UID ? "admin" : data.role || "customer",
          location: data.location || "—",
          createdAt: toDateOrNull(data.createdAt) || priv?.createdAt || null,
          files: userFiles
        });
      });

      // Include any user records present only in private subcollection
      privateByUid.forEach((priv, uid) => {
        if (!userMap.has(uid)) {
          const userFiles = filesByUid.get(uid) || [];
          userMap.set(uid, {
            uid,
            name: priv.email?.split("@")[0] || "SmartBridge User",
            email: priv.email || "No email on record",
            role: uid === ADMIN_UID ? "admin" : "customer",
            location: "—",
            createdAt: priv.createdAt || null,
            files: userFiles
          });
        }
      });

      // Include any file owners whose user doc has not been created yet
      filesByUid.forEach((userFiles, uid) => {
        if (!userMap.has(uid)) {
          userMap.set(uid, {
            uid,
            name: `User ${uid.slice(0, 6)}`,
            email: "No email on record",
            role: uid === ADMIN_UID ? "admin" : "customer",
            location: "—",
            createdAt: null,
            files: userFiles
          });
        }
      });

      const mergedUsers = Array.from(userMap.values()).sort((a, b) => {
        if (b.files.length !== a.files.length) return b.files.length - a.files.length;
        const ta = a.createdAt ? a.createdAt.getTime() : 0;
        const tb = b.createdAt ? b.createdAt.getTime() : 0;
        return tb - ta;
      });

      setUsers(mergedUsers);
      setSelectedUid((prev) => {
        if (prev && mergedUsers.some((u) => u.uid === prev)) return prev;
        return mergedUsers[0]?.uid ?? null;
      });
    } catch (err: any) {
      setError(err?.message || "Failed to load Firestore users and files.");
    } finally {
      setLoading(false);
    }
  }, [authReady, firebaseUid]);

  useEffect(() => {
    loadAdminDirectory();
  }, [loadAdminDirectory]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const selectedUser = useMemo(
    () => users.find((u) => u.uid === selectedUid) || null,
    [users, selectedUid]
  );

  const totalFilesCount = useMemo(
    () => users.reduce((sum, u) => sum + u.files.length, 0),
    [users]
  );

  const activeFileOwnersCount = useMemo(
    () => users.filter((u) => u.files.length > 0).length,
    [users]
  );

  if (authReady && firebaseUid !== ADMIN_UID) {
    return (
      <div className="bg-white border border-amber-300 rounded-2xl p-8 text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4" />
          Admin Session Verification Required
        </div>
        <h3 className="text-lg font-bold text-[#0b3b2b]">Sign in with Firebase Auth to access Firestore</h3>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Your browser needs an active Firebase Authentication session for Admin UID{" "}
          <span className="font-mono text-xs bg-[#eef1f3] px-2 py-0.5 rounded">{ADMIN_UID}</span> to query all Firestore users and files.
        </p>
        <button
          type="button"
          onClick={onRequireReauth}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition"
        >
          <LogIn className="w-4 h-4" />
          Sign In Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6" id="admin_dashboard_view">
      {/* Dark Green Admin Banner with Explicit Gold Admin Badge */}
      <div className="bg-[#0b3b2b] text-white rounded-2xl p-6 border border-[#165741] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              id="admin_view_badge"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-[#0b3b2b] text-xs font-extrabold uppercase tracking-wider shadow-sm"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </span>
            <span className="text-xs font-mono text-emerald-200 bg-[#124e39] border border-[#1f6b50] px-2.5 py-1 rounded-lg">
              UID: {ADMIN_UID}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard — Users & Uploaded Files</h1>
          <p className="text-sm text-emerald-100/85">
            Live Firestore directory of all registered accounts, creation timestamps, and user file uploads.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAdminDirectory}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-800 text-white text-sm font-semibold rounded-xl transition shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Refreshing..." : "Refresh Firestore"}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl flex items-start gap-3 text-sm">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-semibold">Could not query Firestore directory</p>
            <p className="text-xs text-rose-700 mt-0.5 break-all font-mono">{error}</p>
          </div>
        </div>
      )}

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Users</p>
            <p className="text-2xl font-bold text-[#0b3b2b] font-mono tabular-nums mt-1">{users.length}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#eef1f3] text-[#0b3b2b]">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Uploaded Files</p>
            <p className="text-2xl font-bold text-[#0b3b2b] font-mono tabular-nums mt-1">{totalFilesCount}</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-700">
            <Files className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Users With Files</p>
            <p className="text-2xl font-bold text-[#0b3b2b] font-mono tabular-nums mt-1">{activeFileOwnersCount}</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
            <FolderOpen className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Master-Detail Users List + Selected User Files */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: All Users List */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-700" />
              <h2 className="font-bold text-[#0b3b2b]">All Firestore Users ({filteredUsers.length})</h2>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search email, name, UID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Loading users from Firestore...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 space-y-1">
              <p className="font-semibold text-slate-700">No matching users found in Firestore</p>
              <p className="text-xs">New users appear automatically when they sign up or sign in.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                const isSelected = selectedUser?.uid === u.uid;
                return (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => setSelectedUid(u.uid)}
                    className={`w-full text-left px-5 py-4 transition flex items-center justify-between gap-4 ${
                      isSelected
                        ? "bg-emerald-50/80 border-l-4 border-l-emerald-600"
                        : "hover:bg-slate-50 border-l-4 border-l-transparent"
                    }`}
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#0b3b2b] truncate">{u.name}</span>
                        {u.uid === ADMIN_UID || u.role === "admin" ? (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-800 text-[10px] font-bold uppercase tracking-wider">
                            Admin
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-[#eef1f3] text-slate-600 text-[10px] font-semibold uppercase tracking-wider">
                            {u.role}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-slate-700">
                        <Mail className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span className="truncate font-medium">{u.email}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          Created: {formatDate(u.createdAt)}
                        </span>
                        <span className="font-mono text-slate-400 truncate max-w-[160px]" title={u.uid}>
                          {u.uid}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div
                        className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold tabular-nums border ${
                          u.files.length > 0
                            ? "bg-amber-50 border-amber-200 text-amber-800"
                            : "bg-[#eef1f3] border-slate-200 text-slate-600"
                        }`}
                      >
                        {u.files.length} {u.files.length === 1 ? "file" : "files"}
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 transition ${
                          isSelected ? "text-emerald-700 translate-x-0.5" : "text-slate-400"
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected User's Uploaded Files */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden lg:sticky lg:top-6">
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FolderOpen className="w-5 h-5 text-amber-600 shrink-0" />
              <h2 className="font-bold text-[#0b3b2b] truncate">
                {selectedUser ? `Files — ${selectedUser.name}` : "User Uploaded Files"}
              </h2>
            </div>
            {selectedUser && (
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-bold tabular-nums shrink-0">
                {selectedUser.files.length}
              </span>
            )}
          </div>

          {!selectedUser ? (
            <div className="p-10 text-center text-sm text-slate-500 space-y-2">
              <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700">Select a user from the list</p>
              <p className="text-xs">Click any user row to inspect their uploaded files from Firestore.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              <div className="p-4 bg-[#eef1f3]/60 space-y-1 text-xs">
                <p className="font-semibold text-[#0b3b2b] truncate">{selectedUser.email}</p>
                <p className="text-slate-500 font-mono truncate">UID: {selectedUser.uid}</p>
                <p className="text-slate-500">Joined: {formatDate(selectedUser.createdAt)}</p>
              </div>

              {selectedUser.files.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500 space-y-1.5">
                  <FileText className="w-9 h-9 text-slate-300 mx-auto" />
                  <p className="font-medium text-slate-700">No files uploaded by this user</p>
                  <p className="text-xs text-slate-500">Files uploaded in the File Manager will appear here.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
                  {selectedUser.files.map((file) => (
                    <div key={file.id} className="p-4 hover:bg-slate-50 transition space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="p-2 rounded-lg bg-[#eef1f3] text-[#0b3b2b] shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0b3b2b] truncate" title={file.fileName}>
                              {file.fileName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">{file.fileType}</p>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                          {formatBytes(file.fileSize)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 pl-10">
                        <span>{formatDate(file.createdAt)}</span>
                        {file.filePath && (
                          <a
                            href={file.filePath}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                          >
                            Open File <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard(props: AdminDashboardProps) {
  return (
    <AdminErrorBoundary>
      <AdminDashboardInner {...props} />
    </AdminErrorBoundary>
  );
}
