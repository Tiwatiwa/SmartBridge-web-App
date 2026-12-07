import { useState } from "react";
import { User, UserRewards } from "../types";
import {
  ShoppingBag,
  Search,
  ShoppingCart,
  MessageSquare,
  FolderClosed,
  LogOut,
  Store,
  ClipboardList,
  MapPin,
  Users,
  Video,
  Wifi,
  WifiOff,
  RefreshCw,
  Menu,
  X,
  Award,
  UserCheck,
  ChevronRight,
  ShieldCheck
} from "lucide-react";
import { ADMIN_UID } from "../utils/firebase";

interface SidebarProps {
  user: User;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  cartCount: number;
  rewards: UserRewards | null;
  offlineMode: boolean;
  onToggleOffline: () => void;
  queuedCount: number;
  onSyncOffline: () => void;
  syncing: boolean;
  onSignOut: () => void;
}

export default function Sidebar({
  user,
  activeTab,
  setActiveTab,
  cartCount,
  rewards,
  offlineMode,
  onToggleOffline,
  queuedCount,
  onSyncOffline,
  syncing,
  onSignOut
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = user.id === ADMIN_UID;
  const isTrader = user.role === "trader";

  const currentPoints = rewards?.points ?? 120;
  const redeemableZk = rewards?.redeemableDiscountZk ?? Math.floor(currentPoints / 10);
  const rewardTier = rewards?.tier ?? "Seedling";

  const menuItems = isAdmin
    ? [
        { id: "admin", label: "Admin Dashboard", icon: ShieldCheck, badgeText: "Admin" },
        { id: "files", label: "My Files", icon: FolderClosed },
      ]
    : isTrader
    ? [
        { id: "shop", label: "My Shop & AI", icon: Store },
        { id: "live", label: "Live Selling", icon: Video },
        { id: "orders", label: "Store Orders", icon: ClipboardList },
        { id: "chats", label: "Customer Chats", icon: MessageSquare },
        { id: "files", label: "Uploaded Files", icon: FolderClosed },
        { id: "profile", label: "My Profile & Points", icon: UserCheck },
      ]
    : [
        { id: "discovery", label: "Marketplace", icon: Search },
        { id: "groups", label: "Group Buying", icon: Users },
        { id: "live", label: "Live Market", icon: Video },
        { id: "cart", label: "Shopping Cart", icon: ShoppingCart, badge: cartCount },
        { id: "orders", label: "Orders & Tracking", icon: ClipboardList },
        { id: "profile", label: "Profile & Rewards", icon: UserCheck, badgeText: `${currentPoints} pts` },
        { id: "chats", label: "Trader Chat", icon: MessageSquare },
        { id: "files", label: "Files", icon: FolderClosed },
      ];

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile top toggle bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 bg-[#0b3b2b] text-white px-4 py-3 flex items-center justify-between border-b border-[#165741]">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-emerald-600 rounded-lg border border-amber-400/50">
            <ShoppingBag className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-base tracking-tight whitespace-nowrap">SmartBridge Market</span>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg text-emerald-100 hover:bg-[#144d39]"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Backdrop for mobile drawer */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/60 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed md:sticky top-0 left-0 z-50 w-72 bg-[#0b3b2b] border-r border-[#165741] text-emerald-50 flex flex-col justify-between h-screen transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
        id="app_sidebar"
      >
        <div className="overflow-y-auto flex-1">
          {/* Brand */}
          <div className="p-5 border-b border-[#165741] flex items-center gap-3" id="sidebar_header_brand">
            <div className="p-2 bg-emerald-600 rounded-xl border border-amber-400/50 shrink-0 shadow-sm">
              <ShoppingBag className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <span className="text-lg font-bold tracking-tight text-white block truncate">SmartBridge Market</span>
              <span className="text-[11px] text-amber-300 font-medium block truncate">Intelligent Local Commerce</span>
            </div>
          </div>

          {/* User Profile & Visual Rewards Badge */}
          <div className="p-5 border-b border-[#165741] bg-[#082d21] space-y-3" id="sidebar_user_profile_box">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#134e3a] border border-amber-400/60 flex items-center justify-center text-sm font-bold text-amber-300 uppercase shrink-0">
                {user.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-semibold text-white truncate">{user.name}</p>
                  {isAdmin && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#0b3b2b] text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                      Admin
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-emerald-200/80 text-xs">
                  {isAdmin ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">Admin Console · Full Directory</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">{user.location} Hub · {isTrader ? "Seller" : "Buyer"}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {isAdmin ? (
              <div
                id="sidebar_admin_status_badge"
                className="w-full p-3 rounded-xl border bg-[#134e3a] border-amber-400/70 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300 border border-amber-400/40 shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] text-amber-200 font-semibold block truncate">Administrator Mode</span>
                    <span className="text-xs font-mono text-white block truncate">All Users & Files</span>
                  </div>
                </div>
              </div>
            ) : (
              /* Gold Highlight Reward Points & Discount Badge */
              <button
                type="button"
                onClick={() => handleNavClick("profile")}
                id="sidebar_rewards_badge"
                className={`w-full text-left p-3 rounded-xl border transition group ${
                  activeTab === "profile"
                    ? "bg-[#134e3a] border-amber-400"
                    : "bg-[#0f4130] hover:bg-[#144f3b] border-[#1f6b50]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 rounded-lg bg-amber-400/15 text-amber-300 border border-amber-400/30 shrink-0">
                      <Award className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] text-emerald-200/80 block truncate">{rewardTier} Rewards</span>
                      <span className="text-sm font-bold text-white font-mono tabular-nums block">
                        {currentPoints} pts
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/50 text-amber-300 font-mono text-[11px] font-bold tabular-nums">
                      ZK {redeemableZk} off
                    </span>
                    <span className="text-[10px] text-emerald-200/80 flex items-center justify-end gap-0.5 mt-1 group-hover:text-amber-300 transition">
                      Tracker <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </button>
            )}
          </div>

          {/* Navigation Menu */}
          <nav className="p-3.5 space-y-1" id="sidebar_menu_navigation">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg transition text-sm font-medium outline-none ${
                    isActive
                      ? "bg-emerald-600 text-white shadow-sm ring-1 ring-amber-400/50"
                      : "text-emerald-100/90 hover:bg-[#134e3a] hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-amber-300" : "text-emerald-300/90"}`} />
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 bg-amber-400 text-[#0b3b2b] rounded-md text-xs font-mono font-bold tabular-nums shrink-0">
                      {item.badge}
                    </span>
                  )}
                  {"badgeText" in item && item.badgeText && (
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold tabular-nums shrink-0 ${
                      isActive ? "bg-[#0b3b2b] text-amber-300" : "bg-[#134e3a] text-amber-300"
                    }`}>
                      {item.badgeText}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Offline Connectivity & Sign Out Footer */}
        <div className="p-3.5 border-t border-[#165741] space-y-2.5" id="sidebar_footer_logout">
          <div className="p-3 rounded-xl bg-[#082d21] border border-[#1a5f47] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-50">
                {offlineMode ? (
                  <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <span>{offlineMode ? "Offline Mode" : "Online Sync"}</span>
              </div>
              <button
                type="button"
                onClick={onToggleOffline}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white transition whitespace-nowrap"
              >
                {offlineMode ? "Go Online" : "Test Offline"}
              </button>
            </div>
            {queuedCount > 0 && (
              <div className="flex items-center justify-between pt-1 border-t border-[#1a5f47]">
                <span className="text-[11px] text-amber-300 tabular-nums">
                  {queuedCount} queued order{queuedCount > 1 ? "s" : ""}
                </span>
                {!offlineMode && (
                  <button
                    type="button"
                    onClick={onSyncOffline}
                    disabled={syncing}
                    className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3 h-3 ${syncing ? "animate-spin" : ""}`} />
                    {syncing ? "Syncing" : "Sync Now"}
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            onClick={onSignOut}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 rounded-lg transition outline-none"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
