"use client";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, responseError } from '../../../lib/api';

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      if (!response.ok) {
        setError(await responseError(response));
        return;
      }
      const data = await response.json();
      if (!['admin', 'staff'].includes(data.user?.role)) {
        setError('Tài khoản này không có quyền truy cập khu vực quản trị.');
        return;
      }
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      router.replace('/admin');
    } catch {
      setError('Không thể kết nối đến máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  return <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
    <section className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full border border-indigo-100">
      <div className="text-center mb-6">
        <div className="text-4xl mb-2">🛡️</div>
        <h1 className="text-2xl font-extrabold text-slate-900">Đăng nhập quản trị</h1>
        <p className="text-xs text-slate-500 mt-2">Dành cho quản trị viên và nhân viên kiểm duyệt</p>
      </div>
      {error && <div role="alert" className="bg-rose-50 text-rose-700 text-xs font-bold p-3 rounded-xl mb-4 border border-rose-200">{error}</div>}
      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label htmlFor="admin-username" className="block text-xs font-bold text-slate-900 mb-1">Tên quản trị viên</label>
          <input id="admin-username" required autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} className="w-full border-2 border-indigo-100 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="Nhập tên tài khoản" />
        </div>
        <div>
          <label htmlFor="admin-password" className="block text-xs font-bold text-slate-900 mb-1">Mật khẩu</label>
          <input id="admin-password" required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} className="w-full border-2 border-indigo-100 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="Nhập mật khẩu" />
        </div>
        <button disabled={submitting} className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black py-3 rounded-xl text-sm shadow-md transition-all">
          {submitting ? 'Đang đăng nhập...' : 'ĐĂNG NHẬP QUẢN TRỊ'}
        </button>
      </form>
      <div className="flex justify-between mt-6 text-xs font-semibold">
        <Link href="/login" className="text-indigo-600 hover:underline">Đăng nhập người dùng</Link>
        <Link href="/" className="text-slate-500 hover:text-indigo-600">← Trang chủ</Link>
      </div>
    </section>
  </main>;
}
