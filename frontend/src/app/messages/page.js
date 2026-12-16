"use client";
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, responseError } from '../../lib/api';

export default function MessagesPage() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [userId, setUserId] = useState('');
  const [error, setError] = useState('');

  const loadConversations = useCallback(async () => {
    const res = await apiFetch('/api/conversations');
    if (!res.ok) throw new Error(await responseError(res));
    const items = await res.json();
    setConversations(items);
    const requestedId = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('conversationId') : '';
    setActiveId(current => current || requestedId || items[0]?._id || '');
  }, []);

  const loadMessages = useCallback(async (id) => {
    if (!id) return;
    const res = await apiFetch(`/api/conversations/${id}/messages`);
    if (!res.ok) return;
    setMessages(await res.json());
  }, []);

  useEffect(() => {
    // Phiên người dùng được khôi phục sau hydration ở trình duyệt.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setUserId(JSON.parse(localStorage.getItem('user') || '{}')._id || ''); } catch { /* signed out */ }
    loadConversations().catch(err => setError(err.message || 'Đăng nhập để xem tin nhắn.'));
  }, [loadConversations]);

  useEffect(() => {
    if (!activeId) return;
    // Tải ban đầu và đồng bộ định kỳ với API chat.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMessages(activeId);
    const timer = setInterval(() => loadMessages(activeId), 4000);
    return () => clearInterval(timer);
  }, [activeId, loadMessages]);

  const send = async (event) => {
    event.preventDefault();
    if (!text.trim() || !activeId) return;
    const res = await apiFetch(`/api/conversations/${activeId}/messages`, { method: 'POST', body: JSON.stringify({ text }) });
    if (!res.ok) return setError(await responseError(res));
    const message = await res.json();
    setMessages(current => [...current, message]);
    setText('');
    loadConversations();
  };

  const otherParticipant = (conversation) => conversation.participants?.find(person => person._id !== userId);

  return <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-4 md:p-7">
    <div className="max-w-6xl mx-auto flex flex-col gap-4 h-[calc(100vh-2rem)] md:h-[calc(100vh-3.5rem)]">
      <header className="flex justify-between items-center bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 px-6 py-4 rounded-2xl shadow-lg text-white shrink-0">
        <div><h1 className="text-xl font-extrabold">💬 Tin nhắn</h1><p className="text-xs text-indigo-100">Trao đổi trực tiếp về phòng trọ</p></div>
        <Link href="/" className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-xl text-sm font-bold">← Trang chủ</Link>
      </header>
      {error && <p className="bg-rose-50 text-rose-700 border border-rose-200 rounded-xl px-4 py-2 text-sm">{error} <Link href="/login" className="font-bold underline">Đăng nhập</Link></p>}
      <section className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[300px_1fr] bg-white rounded-2xl shadow-lg border border-indigo-100 overflow-hidden">
        <aside className="border-b md:border-b-0 md:border-r border-indigo-100 overflow-y-auto">
          <h2 className="px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-indigo-700 bg-indigo-50">Cuộc trò chuyện</h2>
          {conversations.map(conversation => {
            const person = otherParticipant(conversation);
            return <button key={conversation._id} onClick={() => setActiveId(conversation._id)} className={`w-full text-left px-4 py-3 border-b border-indigo-50 ${activeId === conversation._id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}>
              <p className="font-bold text-slate-900 text-sm">{person?.username || 'Người dùng'}</p>
              <p className="text-xs text-indigo-700 truncate">{conversation.room?.title || 'Phòng trọ'}</p>
              <p className="text-xs text-slate-500 truncate mt-1">{conversation.lastMessage || 'Bắt đầu trò chuyện'}</p>
            </button>;
          })}
          {conversations.length === 0 && <p className="p-4 text-xs text-slate-500">Chưa có cuộc trò chuyện nào.</p>}
        </aside>
        <div className="flex flex-col min-h-0">
          {activeId ? <>
            <div className="px-5 py-3 border-b border-indigo-100 bg-white flex justify-between items-center gap-3">
              <div><p className="font-extrabold text-slate-900">{otherParticipant(conversations.find(item => item._id === activeId) || {})?.username || 'Tin nhắn'}</p><p className="text-xs text-slate-500">{conversations.find(item => item._id === activeId)?.room?.title}</p></div>
              {conversations.find(item => item._id === activeId)?.room?._id && <Link className="text-xs font-bold text-indigo-700 hover:underline" href={`/rooms/${conversations.find(item => item._id === activeId).room._id}`}>Xem tin phòng</Link>}
            </div>
            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3 bg-slate-50">
              {messages.map(message => <div key={message._id} className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${message.sender?._id === userId ? 'self-end bg-indigo-600 text-white' : 'self-start bg-white border border-indigo-100 text-slate-800'}`}>
                {message.sender?._id !== userId && <p className="text-[10px] font-bold opacity-70 mb-1">{message.sender?.username}</p>}
                <p className="whitespace-pre-wrap break-words">{message.text}</p><p className="text-[10px] opacity-60 text-right mt-1">{new Date(message.createdAt).toLocaleString('vi-VN')}</p>
              </div>)}
              {messages.length === 0 && <p className="text-sm text-slate-500 text-center mt-8">Gửi tin nhắn đầu tiên để bắt đầu trao đổi.</p>}
            </div>
            <form onSubmit={send} className="p-3 border-t border-indigo-100 flex gap-2">
              <input value={text} onChange={event => setText(event.target.value)} className="flex-1 border-2 border-indigo-100 bg-indigo-50/30 px-4 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-indigo-500" placeholder="Nhập tin nhắn..." />
              <button className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 rounded-xl text-sm font-bold">Gửi</button>
            </form>
          </> : <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">Chọn cuộc trò chuyện để xem nội dung.</div>}
        </div>
      </section>
    </div>
  </main>;
}
