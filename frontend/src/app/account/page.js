"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, responseError } from '../../lib/api';

const statusText = { pending: 'Chờ xác nhận thanh toán', confirmed: 'Đã xác nhận', rejected: 'Từ chối', expired: 'Đã hết hạn', cancelled: 'Đã hủy', paid: 'Đã thanh toán' };

export default function AccountPage() {
  const [user, setUser] = useState(null);
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [verificationFile, setVerificationFile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [receiptDrafts, setReceiptDrafts] = useState({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const [profileRes, appointmentRes, orderRes] = await Promise.all([apiFetch('/api/auth/me'), apiFetch('/api/appointments'), apiFetch('/api/orders')]);
    if (!profileRes.ok) throw new Error(await responseError(profileRes));
    const profile = (await profileRes.json()).user;
    setUser(profile);
    setPhone(profile.phone || '');
    if (appointmentRes.ok) setAppointments(await appointmentRes.json());
    if (orderRes.ok) setOrders(await orderRes.json());
  };

  useEffect(() => {
    // Lấy dữ liệu tài khoản sau khi component được mount ở trình duyệt.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch(err => setError(err.message));
  }, []);

  const saveProfile = async (event) => {
    event.preventDefault();
    const res = await apiFetch('/api/auth/profile', { method: 'PUT', body: JSON.stringify({ phone }) });
    if (!res.ok) return setError(await responseError(res));
    setNotice('Đã cập nhật thông tin cá nhân.'); setError('');
  };

  const changePassword = async (event) => {
    event.preventDefault();
    const res = await apiFetch('/api/auth/password', { method: 'PUT', body: JSON.stringify({ currentPassword, newPassword }) });
    if (!res.ok) return setError(await responseError(res));
    setCurrentPassword(''); setNewPassword(''); setNotice('Đã đổi mật khẩu.'); setError('');
  };

  const requestVerification = async () => {
    if (!verificationFile) return setError('Chọn ảnh giấy tờ trước khi gửi yêu cầu xác minh.');
    if (verificationFile.size > 5 * 1024 * 1024) return setError('Ảnh giấy tờ phải nhỏ hơn 5 MB.');
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(verificationFile);
    });
    const res = await apiFetch('/api/auth/verification', { method: 'POST', body: JSON.stringify({ dataUrl }) });
    if (!res.ok) return setError(await responseError(res));
    setVerificationFile(null);
    setNotice('Đã gửi yêu cầu xác minh. Tệp giấy tờ được mã hóa khi lưu và xóa sau khi xác minh thành công.');
    load();
  };

  const updateAppointment = async (id, status) => {
    const res = await apiFetch(`/api/appointments/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (!res.ok) return setError(await responseError(res));
    load();
  };

  const submitReceipt = async order => {
    const draft = receiptDrafts[order._id] || {};
    const res = await apiFetch(`/api/orders/${order._id}/receipt`, { method: 'PATCH', body: JSON.stringify(draft) });
    if (!res.ok) return setError(await responseError(res));
    setNotice('Đã gửi thông tin giao dịch. Đơn hàng sẽ được cập nhật sau khi quản trị viên kiểm tra.');
    setError('');
    load();
  };

  return <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-5 md:p-8">
    <div className="max-w-5xl mx-auto flex flex-col gap-5">
      <header className="flex flex-wrap justify-between items-center gap-3 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 px-6 py-5 rounded-2xl shadow-lg text-white">
        <div><h1 className="text-2xl font-extrabold">👤 Tài khoản</h1><p className="text-xs text-indigo-100">Thông tin cá nhân, lịch hẹn và dịch vụ</p></div>
        <Link href="/" className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-xl text-sm font-bold">← Trang chủ</Link>
      </header>
      {notice && <p className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm font-semibold">{notice}</p>}
      {error && <p className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm font-semibold">{error} <Link href="/login" className="underline">Đăng nhập</Link></p>}
      {user && <>
        <section className="bg-white rounded-2xl shadow-md border border-indigo-100 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><div><h2 className="font-extrabold text-slate-900">{user.username}</h2><p className="text-xs text-slate-500">Vai trò: {({ tenant: 'Khách thuê', landlord: 'Chủ trọ', staff: 'Nhân viên', admin: 'Quản trị viên' })[user.role]}</p></div><span className={`px-3 py-1 rounded-full text-xs font-bold ${user.verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{user.verified ? 'Đã xác minh' : 'Chưa xác minh'}</span></div>
          <form onSubmit={saveProfile} className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end"><div><label className="block text-xs font-bold text-slate-700 mb-1">Số điện thoại</label><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900" placeholder="Số điện thoại liên hệ" /></div><button className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl text-sm font-bold">Lưu thông tin</button></form>
          {user.role === 'landlord' && (user.verified ? <p className="mt-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3 text-xs font-bold">Tài khoản chủ trọ đã được xác minh.</p> : <div className="mt-4 bg-indigo-50 border border-indigo-100 rounded-xl p-3 flex flex-wrap justify-between items-center gap-3"><div className="flex-1 min-w-64"><p className="text-xs text-indigo-900">Tải ảnh CCCD/giấy tờ xác minh. Tệp được mã hóa khi lưu, chỉ quản trị viên được quyền mới xem. Tệp bị xóa sau khi hồ sơ được duyệt hoặc từ chối.</p>{user.verificationRequestedAt && <p className="text-[11px] text-amber-700 font-bold mt-1">Đã gửi yêu cầu · {new Date(user.verificationRequestedAt).toLocaleDateString('vi-VN')}</p>}{user.verificationDecisionReason && <p className="text-[11px] text-rose-700 font-semibold mt-1">Lý do hồ sơ trước chưa được chấp nhận: {user.verificationDecisionReason}</p>}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setVerificationFile(e.target.files?.[0] || null)} className="mt-2 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-100 file:px-3 file:py-2 file:font-bold file:text-indigo-700" /></div><button onClick={requestVerification} disabled={!verificationFile || Boolean(user.verificationRequestedAt)} className="bg-white border border-indigo-200 hover:bg-indigo-100 disabled:opacity-50 text-indigo-700 px-4 py-2 rounded-lg text-xs font-bold">{user.verificationRequestedAt ? 'Đang chờ duyệt' : 'Gửi xác minh'}</button></div>)}
        </section>

        <section className="bg-white rounded-2xl shadow-md border border-indigo-100 p-5">
          <h2 className="font-extrabold text-slate-900 mb-4">Đổi mật khẩu</h2>
          <form onSubmit={changePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"><div><label className="block text-xs font-bold text-slate-700 mb-1">Mật khẩu hiện tại</label><input required type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className="w-full border-2 border-indigo-100 p-3 rounded-xl text-sm text-slate-900" /></div><div><label className="block text-xs font-bold text-slate-700 mb-1">Mật khẩu mới</label><input required minLength={8} type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full border-2 border-indigo-100 p-3 rounded-xl text-sm text-slate-900" /></div><button className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl text-sm font-bold">Cập nhật mật khẩu</button></form>
        </section>

        <section className="bg-white rounded-2xl shadow-md border border-indigo-100 p-5">
          <h2 className="font-extrabold text-slate-900 mb-4">📅 Lịch hẹn xem phòng</h2>
          <div className="flex flex-col gap-3">{appointments.map(item => <article key={item._id} className="border border-indigo-100 rounded-xl p-4 flex flex-wrap justify-between items-center gap-3"><div><Link href={`/rooms/${item.room?._id}`} className="font-bold text-indigo-800 hover:underline">{item.room?.title || 'Tin phòng'}</Link><p className="text-xs text-slate-600">{new Date(item.requestedAt).toLocaleString('vi-VN')} · Khách: {item.tenant?.username}</p>{item.message && <p className="text-xs text-slate-500 mt-1">{item.message}</p>}</div><div className="flex items-center gap-2"><span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full text-xs font-bold">{statusText[item.status]}</span>{String(item.owner?._id) === String(user._id) && item.status === 'pending' && <><button onClick={() => updateAppointment(item._id, 'confirmed')} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold">Xác nhận</button><button onClick={() => updateAppointment(item._id, 'rejected')} className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-1.5 rounded-lg text-xs font-bold">Từ chối</button></>}</div></article>)}{appointments.length === 0 && <p className="text-sm text-slate-500">Chưa có lịch hẹn nào.</p>}</div>
        </section>

        <section className="bg-white rounded-2xl shadow-md border border-indigo-100 p-5">
          <h2 className="font-extrabold text-slate-900 mb-4">⭐ Yêu cầu đẩy tin</h2>
          <div className="flex flex-col gap-3">{orders.map(order => <article key={order._id} className="border border-indigo-100 rounded-xl p-4">
            <div className="flex flex-wrap justify-between gap-2"><div><p className="text-sm font-semibold text-slate-800">{order.room?.title} · {Number(order.amount).toLocaleString('vi-VN')} VNĐ</p><p className="mt-1 text-xs text-slate-500">Mã nội dung chuyển khoản: <strong>{order.paymentReference || order.payment?.paymentReference || '—'}</strong></p></div><span className={`h-fit px-3 py-1 rounded-full text-xs font-bold ${order.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : order.status === 'rejected' || order.status === 'expired' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{statusText[order.status] || order.status}</span></div>
            {order.status === 'pending' && <div className="mt-3 grid gap-4 rounded-xl bg-indigo-50/60 p-3 md:grid-cols-[180px_1fr]">{order.payment?.configured ? <img src={order.payment.qrUrl} alt="Mã QR thanh toán" className="w-44 rounded-lg border bg-white p-2" /> : <p className="text-sm text-amber-800">{order.payment?.instructions || 'Chưa cấu hình tài khoản nhận thanh toán.'}</p>}<div className="text-sm text-slate-700"><p>Ngân hàng: <strong>{order.payment?.bankCode || 'Chưa cấu hình'}</strong></p><p>Số tài khoản: <strong>{order.payment?.accountNumber || '—'}</strong></p><p>Người nhận: <strong>{order.payment?.accountName || '—'}</strong></p><p>Số tiền: <strong>{Number(order.amount).toLocaleString('vi-VN')} VNĐ</strong></p><p>Nội dung: <strong>{order.paymentReference || order.payment?.paymentReference}</strong></p><p className="mt-2 text-xs text-amber-800">Sau khi chuyển khoản, nhập mã giao dịch để quản trị viên đối chiếu. Tin được đẩy sau khi thanh toán được xác nhận.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2"><input value={receiptDrafts[order._id]?.transactionCode ?? order.transactionCode ?? ''} onChange={event => setReceiptDrafts(current => ({ ...current, [order._id]: { ...current[order._id], transactionCode: event.target.value } }))} className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-900" placeholder="Mã giao dịch (nếu có)" /><input value={receiptDrafts[order._id]?.paymentNote ?? order.paymentNote ?? ''} onChange={event => setReceiptDrafts(current => ({ ...current, [order._id]: { ...current[order._id], paymentNote: event.target.value } }))} className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-900" placeholder="Ghi chú thanh toán (nếu có)" /></div><button onClick={() => submitReceipt(order)} className="mt-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white">Gửi thông tin giao dịch</button>
            </div></div>}
          </article>)}{orders.length === 0 && <p className="text-sm text-slate-500">Chưa có yêu cầu thanh toán nào.</p>}</div>
        </section>
      </>}
    </div>
  </main>;
}
