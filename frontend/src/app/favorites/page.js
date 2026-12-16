"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, assetUrl, responseError } from '../../lib/api';

export default function FavoritesPage() {
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState('');

  const load = async () => {
    const res = await apiFetch('/api/favorites');
    if (!res.ok) return setError(await responseError(res));
    setRooms(await res.json());
  };

  useEffect(() => {
    // Danh sách yêu thích cần token client-side.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch(() => setError('Không tải được danh sách yêu thích.'));
  }, []);

  const remove = async (id) => {
    const res = await apiFetch(`/api/favorites/${id}`, { method: 'DELETE' });
    if (res.ok) setRooms(current => current.filter(room => room._id !== id));
  };

  return <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-5 md:p-8">
    <div className="max-w-5xl mx-auto flex flex-col gap-5">
      <header className="flex flex-wrap justify-between items-center gap-3 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 px-6 py-5 rounded-2xl shadow-lg text-white">
        <div><h1 className="text-2xl font-extrabold">♥ Phòng trọ yêu thích</h1><p className="text-xs text-indigo-100">Danh sách phòng bạn đã lưu để xem lại</p></div>
        <Link href="/" className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-xl text-sm font-bold">← Trang chủ</Link>
      </header>
      {error && <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-4 text-sm font-semibold">{error}<Link href="/login" className="ml-2 underline">Đăng nhập</Link></div>}
      {rooms.length === 0 && !error && <div className="bg-white rounded-2xl p-10 text-center border border-indigo-100 text-slate-600">Bạn chưa lưu phòng nào. <Link href="/" className="text-indigo-700 font-bold underline">Tìm phòng trọ</Link></div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rooms.map(room => <article key={room._id} className="bg-white rounded-2xl shadow-md border border-indigo-100 overflow-hidden flex">
          <Link href={`/rooms/${room._id}`} className="w-36 sm:w-48 shrink-0 bg-indigo-50"><img src={assetUrl(room.image || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=500&q=80')} alt={room.title} className="w-full h-full min-h-40 object-cover" /></Link>
          <div className="p-4 flex flex-col justify-between flex-1 gap-3">
            <div><Link href={`/rooms/${room._id}`} className="font-extrabold text-slate-900 hover:text-indigo-700">{room.title}</Link><p className="text-rose-600 font-black mt-1">{Number(room.price).toLocaleString('vi-VN')} VNĐ/tháng</p><p className="text-xs text-slate-500 mt-1">{room.address}</p></div>
            <button onClick={() => remove(room._id)} className="self-start bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 px-3 py-1.5 rounded-lg text-xs font-bold">Bỏ yêu thích</button>
          </div>
        </article>)}
      </div>
    </div>
  </main>;
}
