"use client";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, responseError } from '../../lib/api';

export default function Register() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('tenant');
  const [error, setError] = useState('');

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, phone, role })
      });
      if (res.ok) {
        const data = await res.json();
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        router.push('/');
      } else {
        setError(await responseError(res));
      }
    } catch (err) {
      setError("Không thể kết nối đến máy chủ!");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full border border-indigo-100">
        <div className="text-center mb-6">
          <div className="text-4xl mb-2">📝</div>
          <h1 className="text-2xl font-extrabold text-slate-900">Đăng Ký Tài Khoản</h1>
          <p className="text-xs text-slate-500 mt-1">Nhập thông tin tài khoản và số điện thoại của bạn</p>
        </div>

        {error && <div className="bg-rose-50 text-rose-600 text-xs font-bold p-3 rounded-xl mb-4 border border-rose-200">{error}</div>}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-900 mb-1">Tên tài khoản</label>
            <input required type="text" className="w-full border-2 border-indigo-100 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="Chọn username..."
              value={username} onChange={e => setUsername(e.target.value)} />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-900 mb-1">Số điện thoại cá nhân</label>
            <input required type="tel" className="w-full border-2 border-indigo-100 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="VD: 0988123456"
              value={phone} onChange={e => setPhone(e.target.value)} />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-900 mb-1">Bạn sử dụng website với vai trò</label>
            <select className="w-full border-2 border-indigo-100 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" value={role} onChange={e => setRole(e.target.value)}>
              <option value="tenant">Khách thuê</option>
              <option value="landlord">Chủ trọ</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-900 mb-1">Mật khẩu</label>
            <input required type="password" className="w-full border-2 border-indigo-100 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="Tạo password..."
              value={password} onChange={e => setPassword(e.target.value)} />
          </div>

          <button 
            type="submit" 
            style={{ backgroundColor: '#059669', color: '#ffffff', fontWeight: 'bold' }}
            className="w-full py-3.5 rounded-xl text-sm shadow-md cursor-pointer transition-all flex items-center justify-center gap-2"
          >
            <span>✨</span>
            <span>ĐĂNG KÝ TÀI KHOẢN</span>
          </button>
        </form>

        <p className="text-center text-xs text-slate-600 mt-6">
          Đã có tài khoản? <Link href="/login" className="text-indigo-600 font-extrabold hover:underline">Đăng nhập</Link>
        </p>
        <div className="text-center mt-4">
          <Link href="/" className="text-xs text-slate-500 hover:text-indigo-600 font-semibold">← Về trang chủ bản đồ</Link>
        </div>
      </div>
    </div>
  );
}
