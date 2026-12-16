"use client";
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { apiFetch, assetUrl, responseError } from '../../../lib/api';

const MapComponent = dynamic(() => import('../../MapComponent'), {
  ssr: false,
  loading: () => <div className="h-full w-full flex items-center justify-center bg-indigo-50 text-indigo-600 font-semibold">🗺️ Đang tải bản đồ...</div>
});

const DEFAULT_IMAGE = "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80";

export default function RoomDetail() {
  const params = useParams();
  const router = useRouter();
  const [room, setRoom] = useState(null);
  const [selectedImage, setSelectedImage] = useState('');
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [favorite, setFavorite] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [ratingSummary, setRatingSummary] = useState({ average: 0, count: 0 });
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentMin, setAppointmentMin] = useState('');
  const [appointmentMessage, setAppointmentMessage] = useState('');
  const [reportReason, setReportReason] = useState('incorrect');
  const [reportDetail, setReportDetail] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!params.id) return;
    apiFetch('/api/categories?type=roomType').then(res => res.ok ? res.json() : []).then(setRoomTypes).catch(() => {});
    let signedIn = null;
    try { signedIn = JSON.parse(localStorage.getItem('user') || 'null'); } catch { /* ignore stale session */ }
    // Khôi phục phiên trình duyệt sau hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(signedIn);
    apiFetch(`/api/rooms/${params.id}`)
      .then(async res => {
        if (!res.ok) throw new Error(await responseError(res, 'Không thể tải tin phòng.'));
        return res.json();
      })
      .then(found => {
        setRoom(found);
        setSelectedImage(found.images?.[0] || found.image || '');
        setLoading(false);
      })
      .catch(err => {
        console.error("Lỗi tải chi tiết:", err);
        setLoading(false);
      });
  }, [params.id]);

  useEffect(() => {
    if (!params.id) return;
    apiFetch(`/api/rooms/${params.id}/reviews`).then(res => res.ok ? res.json() : null).then(data => {
      if (data) { setReviews(data.reviews || []); setRatingSummary({ average: data.average || 0, count: data.count || 0 }); }
    }).catch(() => {});
    if (localStorage.getItem('token')) {
      apiFetch('/api/favorites').then(res => res.ok ? res.json() : []).then(items => setFavorite(items.some(item => item._id === params.id))).catch(() => {});
    }
  }, [params.id]);

  const toggleFavorite = async () => {
    if (!user) return router.push('/login');
    const res = await apiFetch(`/api/favorites/${room._id}`, { method: favorite ? 'DELETE' : 'PUT' });
    if (!res.ok) return alert(await responseError(res));
    setFavorite(!favorite);
  };

  const startChat = async () => {
    if (!user) return router.push('/login');
    const res = await apiFetch('/api/conversations', { method: 'POST', body: JSON.stringify({ roomId: room._id, message: `Xin chào, tôi quan tâm đến phòng “${room.title}”.` }) });
    if (!res.ok) return alert(await responseError(res));
    const data = await res.json();
    router.push(`/messages?conversationId=${data.conversationId}`);
  };

  const requestAppointment = async (event) => {
    event.preventDefault();
    const res = await apiFetch(`/api/rooms/${room._id}/appointments`, { method: 'POST', body: JSON.stringify({ requestedAt: new Date(appointmentDate).toISOString(), message: appointmentMessage }) });
    if (!res.ok) return alert(await responseError(res));
    setAppointmentOpen(false);
    setNotice('Đã gửi yêu cầu xem phòng. Bạn có thể theo dõi tại trang Tài khoản.');
  };

  const sendReport = async (event) => {
    event.preventDefault();
    const res = await apiFetch(`/api/rooms/${room._id}/reports`, { method: 'POST', body: JSON.stringify({ reason: reportReason, detail: reportDetail }) });
    if (!res.ok) return alert(await responseError(res));
    setReportOpen(false);
    setNotice('Đã gửi báo tin cho quản trị viên.');
  };

  const sendReview = async (event) => {
    event.preventDefault();
    if (!user) return router.push('/login');
    const res = await apiFetch(`/api/rooms/${room._id}/reviews`, { method: 'POST', body: JSON.stringify({ rating: Number(rating), comment: reviewText }) });
    if (!res.ok) return alert(await responseError(res));
    setReviewText('');
    const refreshed = await apiFetch(`/api/rooms/${room._id}/reviews`).then(response => response.json());
    setReviews(refreshed.reviews || []);
    setRatingSummary({ average: refreshed.average || 0, count: refreshed.count || 0 });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex items-center justify-center">
        <p className="text-indigo-800 font-bold text-lg animate-pulse">Đang tải thông tin phòng trọ...</p>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 flex flex-col items-center justify-center gap-4">
        <p className="text-xl font-bold text-slate-700">Không tìm thấy thông tin phòng trọ này!</p>
        <Link href="/" className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold">← Về trang chủ</Link>
      </div>
    );
  }

  const roomImages = [...new Set([...(room.images || []), room.image].filter(Boolean))].slice(0, 12);
  const roomImg = assetUrl(selectedImage || roomImages[0]) || DEFAULT_IMAGE;
  const roomOwnerId = typeof room.owner === 'object' ? room.owner?._id : room.owner;
  const canManage = user && (['admin', 'staff'].includes(user.role) || String(roomOwnerId || '') === String(user._id));

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-6">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        <div className="flex justify-between items-center bg-white/90 backdrop-blur-md px-6 py-4 rounded-2xl shadow-sm border border-indigo-100">
          <Link href="/" className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2">
            ← Quay lại trang chủ bản đồ
          </Link>
          <span className="text-xs font-bold bg-purple-100 text-purple-700 px-3 py-1 rounded-full">Mã tin: {room._id} · {Number(room.viewCount || 0).toLocaleString('vi-VN')} lượt xem</span>
        </div>

        {notice && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm font-semibold">{notice}</div>}
        {canManage && room.status === 'pending' && <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-xl text-sm font-semibold">Tin này đang chờ quản trị viên duyệt.</div>}

        <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-indigo-100 grid grid-cols-1 md:grid-cols-2 gap-0">
          <div className="relative h-72 md:h-full min-h-[350px] bg-slate-100">
            <img src={roomImg} alt={room.title} className="absolute inset-0 h-full w-full object-cover pb-20" onError={(e) => { e.target.src = DEFAULT_IMAGE; }} />
            <div className="absolute top-4 left-4 bg-gradient-to-r from-rose-500 to-orange-500 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl shadow-lg">🔥 Đang cho thuê</div>
            {roomImages.length > 1 && <div className="absolute bottom-3 left-3 right-3 flex gap-2 overflow-x-auto rounded-xl bg-slate-950/40 p-2">{roomImages.map((url, index) => <button key={`${url}-${index}`} type="button" onClick={() => setSelectedImage(url)} className={`h-14 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${selectedImage === url ? 'border-amber-300' : 'border-white/70'}`}><img src={assetUrl(url)} alt={`Ảnh phòng ${index + 1}`} className="h-full w-full object-cover" /></button>)}</div>}
          </div>

          <div className="p-8 flex flex-col justify-between bg-gradient-to-br from-white via-white to-indigo-50/30">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 mb-3 leading-tight">{room.title}</h1>
              <p className="text-xs font-bold text-indigo-700 mb-3">{roomTypes.find(type => type.normalized === room.roomType)?.name || room.roomType || 'Phòng trọ'}{room.district ? ` · ${room.district}` : ''}</p>
              {room.owner?.username && <p className="text-xs text-slate-600 mb-3">Chủ trọ: <span className="font-bold text-slate-800">{room.owner.username}</span> {room.owner.verified && <span className="text-emerald-700 font-bold">· ✓ Đã xác minh</span>}</p>}
              
              <div className="inline-block bg-rose-50 border border-rose-200 px-4 py-2 rounded-xl shadow-sm mb-5">
                <span className="text-2xl font-black text-rose-600">{room.price ? room.price.toLocaleString('vi-VN') : 0} VNĐ</span>
                <span className="text-xs text-rose-500 font-bold"> / tháng</span>
              </div>

              <div className="space-y-3.5 border-t border-indigo-100 pt-4">
                <div className="flex items-center gap-3 text-slate-700">
                  <span className="text-xl">📐</span>
                  <div>
                    <p className="text-xs text-slate-400 font-semibold">Diện tích phòng</p>
                    <p className="font-bold text-base text-slate-900">{room.area} m²</p>
                  </div>
                </div>
                {room.description && <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3"><p className="text-xs text-indigo-700 font-bold mb-1">Mô tả</p><p className="text-sm text-slate-700 whitespace-pre-wrap">{room.description}</p></div>}
              {room.video && <div className="mt-3 rounded-xl border border-indigo-100 bg-white p-3"><p className="text-xs font-bold text-indigo-700 mb-2">Video giới thiệu phòng</p>{/\.(mp4|webm)(\?|$)/i.test(room.video) || room.video.startsWith('/uploads/') ? <video controls preload="metadata" src={assetUrl(room.video)} className="w-full max-h-72 rounded-lg bg-black" /> : <a href={room.video} target="_blank" rel="noreferrer" className="text-sm font-semibold text-indigo-700 underline">Mở video giới thiệu</a>}</div>}

                <div className="flex items-start gap-3 text-slate-700">
                  <span className="text-xl mt-0.5">📍</span>
                  <div>
                    <p className="text-xs text-slate-400 font-semibold">Địa chỉ chi tiết</p>
                    <p className="font-bold text-sm text-slate-900">{room.address}</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-slate-400 font-semibold mb-2">Tiện ích đi kèm</p>
                  <div className="flex gap-2 flex-wrap">
                    {room.amenities && room.amenities.length > 0 ? (
                      room.amenities.map((item, idx) => (
                        <span key={idx} className="bg-indigo-100 text-indigo-800 text-xs font-extrabold px-3 py-1 rounded-full border border-indigo-200">✨ {item}</span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400 italic">Không có tiện ích đặc biệt</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Hiển thị chính xác số điện thoại được lưu trong database của bài viết đó */}
            <div className="mt-8 pt-5 border-t border-indigo-100 flex flex-col gap-3">
              <div className="bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-2xl flex-1 text-center">
                <p className="text-[11px] text-emerald-600 font-bold uppercase">Số điện thoại liên hệ chủ trọ</p>
                <a href={room.phone && room.phone !== 'Chưa cập nhật' ? `tel:${room.phone.replace(/[^+\d]/g, '')}` : undefined} className="text-emerald-900 font-black text-lg hover:underline">📞 {room.phone || "Chưa cập nhật"}</a>
              </div>
              {!canManage && <div className="grid grid-cols-2 gap-2">
                <button onClick={startChat} className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2.5 rounded-xl text-xs font-bold">💬 Chat với chủ trọ</button>
                <button onClick={() => { setAppointmentMin(new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16)); setAppointmentOpen(true); }} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2.5 rounded-xl text-xs font-bold">📅 Đặt lịch xem</button>
              </div>}
              <div className="flex flex-wrap gap-2">
                {room.status === 'approved' && <>
                  <button onClick={toggleFavorite} className="flex-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs font-bold">{favorite ? '♥ Đã yêu thích' : '♡ Thêm yêu thích'}</button>
                  <button onClick={() => {
                    let ids = [];
                    try { const saved = JSON.parse(localStorage.getItem('compareRooms') || '[]'); ids = Array.isArray(saved) ? saved : []; } catch { /* ignore stale compare data */ }
                    if (ids.includes(room._id)) return alert('Phòng này đã có trong danh sách so sánh.');
                    if (ids.length >= 3) return alert('Bạn chỉ có thể so sánh tối đa 3 phòng.');
                    localStorage.setItem('compareRooms', JSON.stringify([...ids, room._id]));
                    alert('Đã thêm. Mở trang chủ để xem bảng so sánh.');
                  }} className="flex-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 px-3 py-2 rounded-xl text-xs font-bold">⇄ So sánh</button>
                  {!canManage && <button onClick={() => setReportOpen(true)} className="bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 px-3 py-2 rounded-xl text-xs font-bold">⚑ Báo tin</button>}
                </>}
                {canManage && <Link href={`/boost/${room._id}`} className="bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 px-3 py-2 rounded-xl text-xs font-bold">⭐ Đẩy tin</Link>}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl shadow-xl border border-indigo-100">
          <h2 className="text-lg font-extrabold text-slate-900 mb-3 flex items-center gap-2"><span>🗺️</span> Vị trí ghim trên bản đồ khu vực</h2>
          <div className="h-[350px] w-full rounded-2xl overflow-hidden border-2 border-indigo-100">
            <MapComponent rooms={[room]} />
          </div>
        </div>

        <section className="bg-white p-6 rounded-3xl shadow-xl border border-indigo-100">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
            <h2 className="text-lg font-extrabold text-slate-900">⭐ Đánh giá phòng</h2>
            <p className="text-sm font-bold text-amber-700">{ratingSummary.average ? ratingSummary.average.toFixed(1) : 'Chưa có'} / 5 · {ratingSummary.count} đánh giá</p>
          </div>
          {room.status === 'approved' ? <form onSubmit={sendReview} className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center gap-3"><label className="text-xs font-bold text-indigo-800">Số sao</label><select className="border border-indigo-200 rounded-lg px-3 py-1.5 text-sm text-slate-900" value={rating} onChange={e => setRating(e.target.value)}>{[5, 4, 3, 2, 1].map(star => <option key={star} value={star}>{star} sao</option>)}</select></div>
            <textarea rows={2} value={reviewText} onChange={e => setReviewText(e.target.value)} className="w-full border border-indigo-200 rounded-xl p-3 text-sm text-slate-900" placeholder="Chia sẻ trải nghiệm của bạn..." />
            <button className="self-start bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-xs font-bold">Gửi đánh giá</button>
          </form> : <p className="text-sm text-amber-700 bg-amber-50 border border-amber-100 p-3 rounded-xl">Tin đang chờ duyệt nên chưa nhận đánh giá.</p>}
          <div className="mt-4 flex flex-col gap-3">
            {reviews.map(review => <article key={review._id} className="border-b border-indigo-100 pb-3"><div className="flex justify-between gap-3"><p className="text-sm font-bold text-slate-900">{review.user?.username || 'Người dùng'}</p><p className="text-amber-600 text-sm font-extrabold">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</p></div><p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap">{review.comment || 'Chỉ chấm sao'}</p><p className="text-[10px] text-slate-400 mt-1">{new Date(review.createdAt).toLocaleDateString('vi-VN')}</p></article>)}
            {reviews.length === 0 && <p className="text-sm text-slate-500">Chưa có đánh giá. Hãy là người đầu tiên chia sẻ.</p>}
          </div>
        </section>
      </div>

      {appointmentOpen && <div className="fixed inset-0 bg-indigo-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
        <form onSubmit={requestAppointment} className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white flex justify-between"><h2 className="font-extrabold">📅 Đặt lịch xem phòng</h2><button type="button" onClick={() => setAppointmentOpen(false)}>✕</button></div>
          <div className="p-5 flex flex-col gap-3"><label className="text-xs font-bold text-slate-800">Ngày và giờ xem</label><input required type="datetime-local" min={appointmentMin} value={appointmentDate} onChange={e => setAppointmentDate(e.target.value)} className="border-2 border-indigo-100 rounded-xl p-3 text-sm text-slate-900" /><textarea rows={3} value={appointmentMessage} onChange={e => setAppointmentMessage(e.target.value)} className="border-2 border-indigo-100 rounded-xl p-3 text-sm text-slate-900" placeholder="Lời nhắn cho chủ trọ (nếu có)" /><button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3 text-sm font-bold">Gửi yêu cầu</button></div>
        </form>
      </div>}

      {reportOpen && <div className="fixed inset-0 bg-indigo-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
        <form onSubmit={sendReport} className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white flex justify-between"><h2 className="font-extrabold">⚑ Báo tin vi phạm</h2><button type="button" onClick={() => setReportOpen(false)}>✕</button></div>
          <div className="p-5 flex flex-col gap-3"><select className="border-2 border-indigo-100 rounded-xl p-3 text-sm text-slate-900" value={reportReason} onChange={e => setReportReason(e.target.value)}><option value="incorrect">Thông tin sai lệch</option><option value="scam">Nghi ngờ lừa đảo</option><option value="unavailable">Phòng đã hết</option><option value="other">Lý do khác</option></select><textarea rows={4} value={reportDetail} onChange={e => setReportDetail(e.target.value)} className="border-2 border-indigo-100 rounded-xl p-3 text-sm text-slate-900" placeholder="Mô tả chi tiết (không bắt buộc)" /><button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3 text-sm font-bold">Gửi báo cáo</button></div>
        </form>
      </div>}
    </div>
  );
}
