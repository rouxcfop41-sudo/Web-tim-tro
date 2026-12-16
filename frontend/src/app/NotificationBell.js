"use client";
import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { apiFetch } from '../lib/api';

export default function NotificationBell() {
  const pathname = usePathname();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  const load = useCallback(async () => {
    if (!localStorage.getItem('token')) { setAuthenticated(false); setItems([]); setUnread(0); return; }
    setAuthenticated(true);
    const res = await apiFetch('/api/notifications');
    if (!res.ok) return;
    const data = await res.json();
    setItems(data.items || []);
    setUnread(data.unread || 0);
  }, []);

  useEffect(() => {
    load().catch(() => {});
    const timer = window.setInterval(() => load().catch(() => {}), 30000);
    const onVisible = () => { if (document.visibilityState === 'visible') load().catch(() => {}); };
    const onAuthChange = () => load().catch(() => {});
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('auth-change', onAuthChange);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('auth-change', onAuthChange); };
  }, [load, pathname]);

  const markAllRead = async () => {
    const res = await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
    if (res.ok) { setUnread(0); setItems(current => current.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() }))); }
  };

  const openNotification = async item => {
    if (!item.readAt) {
      await apiFetch(`/api/notifications/${item._id}/read`, { method: 'PATCH' });
      setUnread(value => Math.max(0, value - 1));
    }
    const href = item.href?.startsWith('/') ? item.href : '/';
    window.location.href = href;
  };

  if (!localStorageAvailable() || !authenticated) return null;

  return <div className="fixed bottom-4 right-4 z-[100]">
    <button type="button" onClick={() => setOpen(value => !value)} aria-label={`Thông báo chưa đọc: ${unread}`} className="relative rounded-full border border-indigo-200 bg-white px-3 py-2 text-sm font-bold text-indigo-800 shadow-lg hover:bg-indigo-50">
      🔔 Thông báo{unread > 0 && <span className="ml-1 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">{unread > 99 ? '99+' : unread}</span>}
    </button>
    {open && <section className="absolute bottom-full right-0 mb-2 w-[min(92vw,24rem)] overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-2xl">
      <header className="flex items-center justify-between border-b border-indigo-100 bg-indigo-50 px-4 py-3"><p className="font-extrabold text-indigo-950">Thông báo</p><button type="button" onClick={markAllRead} className="text-xs font-bold text-indigo-700 underline">Đánh dấu đã đọc</button></header>
      <div className="max-h-[70vh] overflow-y-auto">{items.map(item => <button type="button" key={item._id} onClick={() => openNotification(item)} className={`block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-indigo-50 ${item.readAt ? 'bg-white' : 'bg-indigo-50/50'}`}><span className="flex items-start justify-between gap-2"><strong className="text-sm text-slate-900">{item.title}</strong>{!item.readAt && <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" />}</span>{item.message && <span className="mt-1 block line-clamp-2 text-xs text-slate-600">{item.message}</span>}<span className="mt-1 block text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleString('vi-VN')}</span></button>)}{items.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Chưa có thông báo.</p>}</div>
    </section>}
  </div>;
}

function localStorageAvailable() {
  return typeof window !== 'undefined';
}
