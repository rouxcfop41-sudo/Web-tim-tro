"use client";
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, responseError } from '../../../lib/api';

export default function BoostPage() {
  const { id } = useParams();
  const [room, setRoom] = useState(null);
  const [packages, setPackages] = useState([]);
  const [submitting, setSubmitting] = useState('');
  const [error, setError] = useState('');
  const [paymentOrder, setPaymentOrder] = useState(null);
  const [payment, setPayment] = useState(null);

  useEffect(() => {
    Promise.all([apiFetch(`/api/rooms/${id}`), apiFetch('/api/packages')]).then(async ([roomRes, packageRes]) => {
      if (!roomRes.ok) throw new Error(await responseError(roomRes));
      setRoom(await roomRes.json());
      if (packageRes.ok) setPackages(await packageRes.json());
    }).catch(err => setError(err.message));
  }, [id]);

  const purchase = async (packageCode) => {
    setSubmitting(packageCode); setError('');
    const res = await apiFetch(`/api/rooms/${id}/orders`, { method: 'POST', body: JSON.stringify({ packageCode }) });
    if (!res.ok) { setError(await responseError(res)); setSubmitting(''); return; }
    const data = await res.json();
    setPaymentOrder(data.order);
    setPayment(data.payment);
    setSubmitting('');
  };

  return <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-5 md:p-8">
    <div className="max-w-4xl mx-auto flex flex-col gap-5">
      <header className="flex justify-between items-center bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 px-6 py-5 rounded-2xl shadow-lg text-white"><div><h1 className="text-2xl font-extrabold">⭐ Đẩy tin phòng trọ</h1><p className="text-xs text-indigo-100">{room?.title || 'Đang tải tin...'}</p></div><Link href="/" className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-xl text-sm font-bold">← Trang chủ</Link></header>
      {error && <p className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm font-semibold">{error}</p>}
      <div className="bg-white border border-indigo-100 rounded-2xl p-5 shadow-md"><h2 className="font-extrabold text-slate-900">Chọn gói hiển thị nổi bật</h2><p className="text-xs text-slate-600 mt-1">Sau khi được xác nhận, tin sẽ được ưu tiên trên danh sách trong thời hạn đã chọn.</p></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{packages.map(plan => <article key={plan.code} className="bg-white border-2 border-indigo-100 hover:border-indigo-400 rounded-2xl shadow-md p-6 flex flex-col gap-4"><div><h3 className="text-lg font-extrabold text-indigo-900">{plan.name}</h3><p className="text-2xl text-rose-600 font-black mt-2">{Number(plan.amount).toLocaleString('vi-VN')} VNĐ</p><p className="text-xs text-slate-500 mt-1">Hiển thị nổi bật trong {plan.durationDays} ngày</p></div><button disabled={Boolean(submitting)} onClick={() => purchase(plan.code)} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-bold">{submitting === plan.code ? 'Đang gửi...' : 'Tạo yêu cầu thanh toán'}</button></article>)}</div>
      {paymentOrder && <section className="bg-white border-2 border-emerald-200 rounded-2xl p-5 shadow-md"><h2 className="font-extrabold text-emerald-900">Đơn thanh toán {paymentOrder.paymentReference}</h2><p className="mt-1 text-sm text-slate-700">Số tiền: <strong>{Number(paymentOrder.amount).toLocaleString('vi-VN')} VNĐ</strong> · Đơn có hiệu lực trong 24 giờ.</p>{payment?.configured ? <div className="mt-4 grid gap-4 sm:grid-cols-[200px_1fr]"><img src={payment.qrUrl} alt="Mã QR chuyển khoản" className="w-48 rounded-lg border bg-white p-2" /><div className="text-sm text-slate-700"><p>Ngân hàng: <strong>{payment.bankCode}</strong></p><p>Số tài khoản: <strong>{payment.accountNumber}</strong></p><p>Người nhận: <strong>{payment.accountName}</strong></p><p>Nội dung: <strong>{payment.addInfo}</strong></p><p className="mt-3 text-xs text-amber-800">Sau khi chuyển khoản, mở mục Tài khoản để gửi mã giao dịch. Tin được đẩy sau khi quản trị viên xác nhận.</p><Link href="/account" className="mt-3 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white">Theo dõi đơn thanh toán</Link></div></div> : <p className="mt-3 text-sm text-amber-800">{payment?.instructions || 'Chưa cấu hình tài khoản nhận thanh toán.'} <Link href="/account" className="ml-2 font-bold underline">Xem đơn trong tài khoản</Link></p>}</section>}
      <section className="bg-amber-50 border border-amber-200 rounded-2xl p-5"><h2 className="font-extrabold text-amber-900">Xác nhận giao dịch</h2><p className="text-xs text-amber-800 mt-1">Mã QR chứa số tiền và nội dung riêng cho đơn hàng. Sau khi chuyển khoản, gửi mã giao dịch trong mục Tài khoản để quản trị viên đối chiếu. Đơn vị thanh toán chưa được cấu hình webhook nên tin chỉ được đẩy sau khi quản trị viên xác nhận.</p></section>
    </div>
  </main>;
}
