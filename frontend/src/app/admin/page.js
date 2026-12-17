"use client";
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, responseError } from '../../lib/api';

const tabs = [
  ['rooms', 'Tin chờ duyệt'], ['reports', 'Báo tin'], ['users', 'Tài khoản'],
  ['orders', 'Thanh toán'], ['categories', 'Danh mục'], ['universities', 'Trường đại học'], ['audit', 'Lịch sử xử lý']
];
const reportReasons = { incorrect: 'Sai thông tin', scam: 'Nghi lừa đảo', unavailable: 'Đã hết phòng', other: 'Khác' };
const reportActions = { hide_room: 'Ẩn tin', restore_room: 'Khôi phục tin', lock_owner: 'Khóa chủ trọ', dismiss: 'Đóng báo cáo' };
const dayString = date => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export default function AdminPage() {
  const [tab, setTab] = useState('rooms');
  const [stats, setStats] = useState(null);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [adminRole, setAdminRole] = useState('');
  const [verificationImage, setVerificationImage] = useState(null);
  const [focusOwnerId, setFocusOwnerId] = useState('');
  const [focusRoomTitle, setFocusRoomTitle] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [categoryType, setCategoryType] = useState('area');
  const [categoryCode, setCategoryCode] = useState('');
  const [reportStatus, setReportStatus] = useState('pending');
  const [dateTo, setDateTo] = useState(() => dayString(new Date()));
  const [dateFrom, setDateFrom] = useState(() => dayString(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)));
  const [universityForm, setUniversityForm] = useState({ id: '', name: '', campus: '', city: '', address: '', lat: '', lng: '' });

  const loadStats = useCallback(async () => {
    const params = new URLSearchParams({ from: dateFrom, to: dateTo });
    const res = await apiFetch(`/api/admin/stats?${params}`);
    if (!res.ok) throw new Error(await responseError(res));
    setStats(await res.json());
  }, [dateFrom, dateTo]);

  const loadTab = useCallback(async (selected = tab) => {
    const endpoints = {
      rooms: '/api/admin/rooms?status=pending',
      reports: `/api/admin/reports?status=${reportStatus}`,
      users: '/api/admin/users', orders: '/api/orders',
      categories: '/api/admin/categories', universities: '/api/admin/universities', audit: '/api/admin/audit'
    };
    setItems([]);
    const res = await apiFetch(endpoints[selected]);
    if (!res.ok) throw new Error(await responseError(res));
    setItems(await res.json());
  }, [tab, reportStatus]);

  useEffect(() => {
    try { setAdminRole(JSON.parse(localStorage.getItem('user') || '{}').role || ''); } catch { /* signed out */ }
    Promise.all([loadStats(), loadTab(tab)]).catch(err => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadStats, loadTab, tab, reportStatus]);

  const refresh = async () => {
    try { await Promise.all([loadStats(), loadTab(tab)]); setError(''); }
    catch (err) { setError(err.message); }
  };

  const moderateRoom = async (room, status) => {
    if (status === 'approved' && !room.owner?.verified) return setError('Hãy xác minh chủ trọ trước khi duyệt tin.');
    const rejectionReason = status === 'rejected' ? window.prompt('Lý do từ chối/ẩn tin:') || '' : '';
    const res = await apiFetch(`/api/admin/rooms/${room._id}`, { method: 'PATCH', body: JSON.stringify({ status, rejectionReason }) });
    if (!res.ok) return setError(await responseError(res));
    refresh();
  };

  const openOwnerVerification = room => {
    if (!room.owner?._id) return setError('Không tìm thấy tài khoản chủ trọ của tin này.');
    setFocusOwnerId(String(room.owner._id));
    setFocusRoomTitle(room.title);
    setError('');
    setTab('users');
  };

  const updateUser = async (person, updates) => {
    if (Object.hasOwn(updates, 'verified')) {
      if (!window.confirm(`${updates.verified ? 'Xác minh' : 'Từ chối xác minh'} tài khoản ${person.username}?`)) return;
      if (!updates.verified) updates.verificationDecisionReason = window.prompt('Lý do từ chối (nếu có):') || '';
    }
    const res = await apiFetch(`/api/admin/users/${person._id}`, { method: 'PATCH', body: JSON.stringify(updates) });
    if (!res.ok) return setError(await responseError(res));
    refresh();
  };

  const viewVerification = async person => {
    const res = await apiFetch(`/api/admin/users/${person._id}/verification-document`);
    if (!res.ok) return setError(await responseError(res));
    const data = await res.json();
    setVerificationImage({ username: person.username, dataUrl: data.dataUrl });
  };

  const createCategory = async event => {
    event.preventDefault();
    const res = await apiFetch('/api/admin/categories', { method: 'POST', body: JSON.stringify({ type: categoryType, name: categoryName, code: categoryCode }) });
    if (!res.ok) return setError(await responseError(res));
    setCategoryName(''); setCategoryCode(''); refresh();
  };

  const deleteCategory = async category => {
    if (!window.confirm(`Xóa danh mục “${category.name}”?`)) return;
    const res = await apiFetch(`/api/admin/categories/${category._id}`, { method: 'DELETE' });
    if (!res.ok) return setError(await responseError(res));
    refresh();
  };

  const saveUniversity = async event => {
    event.preventDefault();
    const editing = Boolean(universityForm.id);
    const url = editing ? `/api/admin/universities/${universityForm.id}` : '/api/admin/universities';
    const res = await apiFetch(url, {
      method: editing ? 'PATCH' : 'POST',
      body: JSON.stringify({ name: universityForm.name, campus: universityForm.campus, city: universityForm.city, address: universityForm.address, lat: universityForm.lat, lng: universityForm.lng })
    });
    if (!res.ok) return setError(await responseError(res));
    setUniversityForm({ id: '', name: '', campus: '', city: '', address: '', lat: '', lng: '' });
    refresh();
  };

  const editUniversity = university => setUniversityForm({
    id: university._id, name: university.name, campus: university.campus || '', city: university.city || '', address: university.address || '',
    lng: String(university.location.coordinates[0]), lat: String(university.location.coordinates[1])
  });

  const deleteUniversity = async university => {
    if (!window.confirm(`Xóa ${university.name}${university.campus ? ` · ${university.campus}` : ''}?`)) return;
    const res = await apiFetch(`/api/admin/universities/${university._id}`, { method: 'DELETE' });
    if (!res.ok) return setError(await responseError(res));
    refresh();
  };

  const resolveReport = async (report, action, status = 'actioned') => {
    const resolution = window.prompt('Ghi chú xử lý báo cáo:') || '';
    const res = await apiFetch(`/api/admin/reports/${report._id}`, {
      method: 'PATCH', body: JSON.stringify({ status, action, resolution })
    });
    if (!res.ok) return setError(await responseError(res));
    refresh();
  };

  const updateOrder = async (order, status) => {
    const transactionCode = status === 'paid' ? window.prompt('Mã giao dịch (nếu có):') || '' : '';
    const paymentNote = status === 'paid' ? window.prompt('Ghi chú xác nhận giao dịch:') || '' : '';
    const res = await apiFetch(`/api/admin/orders/${order._id}`, { method: 'PATCH', body: JSON.stringify({ status, transactionCode, paymentNote }) });
    if (!res.ok) return setError(await responseError(res));
    refresh();
  };

  const statCards = stats && [
    ['Tài khoản', stats.users], ['Tin đăng', stats.rooms], ['Tin chờ duyệt', stats.pendingRooms],
    ['Báo cáo chờ', stats.pendingReports], ['Tài khoản mới trong kỳ', stats.newUsers], ['Tin mới trong kỳ', stats.newListings],
    ['Lượt xem trong kỳ', stats.views], ['Doanh thu trong kỳ', `${Number(stats.revenue).toLocaleString('vi-VN')} VNĐ`],
    ['Đơn chờ thanh toán', stats.pendingOrders]
  ];

  return <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-5 md:p-8">
    <div className="max-w-6xl mx-auto flex flex-col gap-5">
      <header className="flex flex-wrap justify-between items-center gap-3 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 px-6 py-5 rounded-2xl shadow-lg text-white">
        <div><h1 className="text-2xl font-extrabold">🛡️ Quản trị hệ thống</h1><p className="text-xs text-indigo-100">Kiểm duyệt tin, quản lý danh mục và theo dõi hoạt động</p></div>
        <Link href="/" className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-xl text-sm font-bold">← Trang chủ</Link>
      </header>

      {error && <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm font-semibold">{error} {/(đăng nhập|phiên|xác thực|quyền)/i.test(error) && <Link href="/admin/login" className="underline">Đăng nhập quản trị</Link>}</div>}

      <section className="bg-white border border-indigo-100 rounded-2xl p-4 shadow-sm">
        <form onSubmit={event => { event.preventDefault(); loadStats().catch(err => setError(err.message)); }} className="flex flex-wrap items-end gap-3 mb-4">
          <div><label className="block text-xs font-bold text-slate-600 mb-1">Từ ngày</label><input type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)} className="border border-indigo-200 rounded-lg px-3 py-2 text-sm text-slate-900" /></div>
          <div><label className="block text-xs font-bold text-slate-600 mb-1">Đến ngày</label><input type="date" value={dateTo} onChange={event => setDateTo(event.target.value)} className="border border-indigo-200 rounded-lg px-3 py-2 text-sm text-slate-900" /></div>
          <button className="bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm font-bold">Cập nhật thống kê</button>
        </form>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{statCards?.map(([label, value]) => <div key={label} className="bg-indigo-50/60 border border-indigo-100 rounded-xl p-3"><p className="text-xs text-slate-500">{label}</p><p className="text-lg text-indigo-800 font-black mt-1">{value}</p></div>)}</div>
        {stats && <p className="mt-3 text-[11px] text-slate-500">Doanh thu chỉ tính đơn đã xác nhận thanh toán · Số lượt xem được tính tối đa một lượt/người/phòng mỗi ngày.</p>}
      </section>

      <section className="bg-white border border-indigo-100 rounded-2xl shadow-md overflow-hidden">
        <nav className="flex flex-wrap gap-2 p-3 border-b border-indigo-100 bg-indigo-50/50">{tabs.map(([key, label]) => <button key={key} onClick={() => { setFocusOwnerId(''); setFocusRoomTitle(''); setTab(key); }} className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === key ? 'bg-indigo-600 text-white' : 'bg-white border border-indigo-100 text-indigo-700 hover:bg-indigo-50'}`}>{label}</button>)}</nav>

        <div className="p-4 md:p-6 flex flex-col gap-3">
          {tab === 'reports' && <div className="flex items-center gap-2"><label className="text-xs font-bold text-slate-700">Trạng thái báo cáo</label><select value={reportStatus} onChange={event => setReportStatus(event.target.value)} className="border border-indigo-200 rounded-lg px-3 py-2 text-sm text-slate-900"><option value="pending">Đang chờ</option><option value="reviewed">Đã xem</option><option value="actioned">Đã xử lý</option><option value="all">Tất cả</option></select></div>}

          {tab === 'rooms' && items.map(room => <article key={room._id} className="border border-indigo-100 rounded-xl p-4 flex flex-wrap justify-between gap-3">
            <div className="min-w-60 flex-1"><h2 className="font-extrabold text-slate-900">{room.title}</h2><p className="text-xs text-slate-600 mt-1">{room.address} · {Number(room.price).toLocaleString('vi-VN')} VNĐ · {room.area} m²</p><p className="text-xs text-indigo-700 mt-1">Người đăng: {room.owner?.username || 'Tài khoản cũ'} {room.owner?.verified ? '· Đã xác minh' : '· Chưa xác minh'}</p>{room.description && <p className="text-xs text-slate-500 mt-2">{room.description}</p>}<Link href={`/rooms/${room._id}`} className="inline-block mt-2 text-xs font-bold text-indigo-700 underline">Xem tin</Link></div>
            <div className="flex flex-wrap items-center gap-2">{!room.owner?.verified && room.owner?._id && <button onClick={() => openOwnerVerification(room)} className="bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 px-3 py-2 rounded-lg text-xs font-bold">Xác minh chủ trọ</button>}<button onClick={() => moderateRoom(room, 'approved')} disabled={!room.owner?.verified} className="bg-emerald-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-xs font-bold">Duyệt</button><button onClick={() => moderateRoom(room, 'rejected')} className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-2 rounded-lg text-xs font-bold">Từ chối</button></div>
          </article>)}

          {tab === 'reports' && items.map(report => <article key={report._id} className="border border-indigo-100 rounded-xl p-4 flex flex-wrap justify-between gap-3">
            <div className="min-w-60 flex-1"><Link href={report.room?._id ? `/rooms/${report.room._id}` : '#'} className="font-extrabold text-indigo-800 hover:underline">{report.room?.title || 'Tin đã xóa'}</Link><p className="text-xs text-slate-600 mt-1">Người báo: {report.user?.username} · Lý do: {reportReasons[report.reason]} · Trạng thái: {report.status}</p><p className="text-sm text-slate-800 mt-2">{report.detail || 'Không có mô tả bổ sung.'}</p>{report.status !== 'pending' && <p className="text-xs text-emerald-700 mt-2">{report.status === 'actioned' ? reportActions[report.action] || 'Đã xử lý' : 'Đã xem'} · Người xử lý: {report.handledBy?.username || '—'} · {report.resolution || 'Không có ghi chú'} · {report.handledAt ? new Date(report.handledAt).toLocaleString('vi-VN') : ''}</p>}</div>
            <div className="flex flex-wrap items-center gap-2"><button onClick={() => resolveReport(report, '', 'reviewed')} className="bg-indigo-50 border border-indigo-200 text-indigo-700 px-3 py-2 rounded-lg text-xs font-bold">Đánh dấu đã xem</button><button onClick={() => resolveReport(report, 'hide_room')} className="bg-rose-600 text-white px-3 py-2 rounded-lg text-xs font-bold">Ẩn tin</button>{report.room?.status === 'rejected' && <button onClick={() => resolveReport(report, 'restore_room')} className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-2 rounded-lg text-xs font-bold">Khôi phục tin</button>}{adminRole === 'admin' && <button onClick={() => resolveReport(report, 'lock_owner')} className="bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 rounded-lg text-xs font-bold">Khóa chủ trọ</button>}<button onClick={() => resolveReport(report, 'dismiss')} className="bg-slate-100 text-slate-700 px-3 py-2 rounded-lg text-xs font-bold">Đóng báo cáo</button></div>
          </article>)}

          {tab === 'users' && adminRole !== 'admin' && <p className="text-sm text-slate-600 text-center py-8">Chỉ tài khoản quản trị viên mới xem và quản lý được tài khoản.</p>}
          {tab === 'users' && adminRole === 'admin' && focusOwnerId && <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm">Tin <strong>{focusRoomTitle}</strong> đang chờ xác minh chủ trọ. Kiểm tra giấy tờ rồi xác minh tài khoản.</p><button onClick={() => { setFocusOwnerId(''); setFocusRoomTitle(''); setTab('rooms'); }} className="bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs font-bold">Quay lại tin chờ duyệt</button></div>}
          {tab === 'users' && adminRole === 'admin' && items.filter(person => !focusOwnerId || String(person._id) === focusOwnerId).map(person => <article key={person._id} className="border border-indigo-100 rounded-xl p-4 flex flex-wrap justify-between items-center gap-3"><div><p className="font-extrabold text-slate-900">{person.username}</p><p className="text-xs text-slate-600">{person.phone || 'Chưa có số điện thoại'} · {person.role} {person.verificationRequestedAt ? '· Có yêu cầu xác minh' : '· Chưa gửi giấy tờ xác minh'} {person.active === false ? '· Đã khóa' : ''}</p>{person.verificationDecisionReason && <p className="mt-1 text-xs text-amber-700">Lý do xác minh trước: {person.verificationDecisionReason}</p>}</div><div className="flex flex-wrap items-center gap-2">{person.verificationRequestedAt && !person.verified && <><button onClick={() => viewVerification(person)} className="bg-indigo-50 border border-indigo-200 text-indigo-700 px-3 py-2 rounded-lg text-xs font-bold">Xem giấy tờ</button><button onClick={() => updateUser(person, { verified: true })} className="bg-emerald-600 text-white px-3 py-2 rounded-lg text-xs font-bold">Xác minh</button><button onClick={() => updateUser(person, { verified: false })} className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs font-bold">Từ chối hồ sơ</button></>}{!person.verificationRequestedAt && !person.verified && <button onClick={() => updateUser(person, { verified: true })} className="bg-amber-100 text-amber-800 px-3 py-2 rounded-lg text-xs font-bold">Xác minh</button>}{person.verified && <button onClick={() => updateUser(person, { verified: false })} className="bg-emerald-100 text-emerald-800 px-3 py-2 rounded-lg text-xs font-bold">Đã xác minh · Bỏ xác minh</button>}<select value={person.role} disabled={person.role === 'admin'} onChange={event => updateUser(person, { role: event.target.value })} className="border border-indigo-200 rounded-lg px-2 py-2 text-xs text-slate-800"><option value="tenant">Khách thuê</option><option value="landlord">Chủ trọ</option><option value="staff">Nhân viên</option><option value="admin">Quản trị viên</option></select><button onClick={() => updateUser(person, { active: person.active === false })} className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs font-bold">{person.active === false ? 'Mở khóa' : 'Khóa tài khoản'}</button></div></article>)}

          {tab === 'orders' && items.map(order => <article key={order._id} className="border border-indigo-100 rounded-xl p-4 flex flex-wrap justify-between items-center gap-3"><div><p className="font-extrabold text-slate-900">{order.room?.title || 'Tin phòng'} · {Number(order.amount).toLocaleString('vi-VN')} VNĐ</p><p className="text-xs text-slate-600">{order.user?.username} · {order.packageCode} · Mã chuyển khoản: {order.paymentReference || '—'} · Mã giao dịch: {order.transactionCode || '—'}</p><p className="text-xs mt-1 text-amber-700">Trạng thái: {order.status} · Ghi chú: {order.paymentNote || '—'}</p></div>{order.status === 'pending' && adminRole === 'admin' && <div className="flex gap-2"><button onClick={() => updateOrder(order, 'paid')} className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-xs font-bold">Xác nhận đã thanh toán</button><button onClick={() => updateOrder(order, 'rejected')} className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-2 rounded-lg text-xs font-bold">Từ chối</button></div>}</article>)}

          {tab === 'categories' && <><form onSubmit={createCategory} className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex flex-wrap gap-3 items-end"><div><label className="block text-xs font-bold text-indigo-800 mb-1">Loại danh mục</label><select value={categoryType} onChange={event => setCategoryType(event.target.value)} className="border border-indigo-200 rounded-lg p-2 text-sm text-slate-900"><option value="area">Khu vực / quận huyện</option><option value="roomType">Loại phòng</option><option value="amenity">Tiện ích</option></select></div><div className="flex-1 min-w-48"><label className="block text-xs font-bold text-indigo-800 mb-1">Tên hiển thị</label><input required minLength={2} value={categoryName} onChange={event => setCategoryName(event.target.value)} className="w-full border border-indigo-200 rounded-lg p-2 text-sm text-slate-900" placeholder="VD: Cầu Giấy, Studio, Điều hòa" /></div>{categoryType === 'roomType' && <div className="min-w-40"><label className="block text-xs font-bold text-indigo-800 mb-1">Mã loại không dấu</label><input required value={categoryCode} onChange={event => setCategoryCode(event.target.value)} className="w-full border border-indigo-200 rounded-lg p-2 text-sm text-slate-900" placeholder="VD: studio-mini" /></div>}<button className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-xs font-bold">Thêm danh mục</button></form>{items.map(category => <article key={category._id} className="border border-indigo-100 rounded-xl p-3 flex justify-between items-center"><div><p className="font-bold text-slate-900">{category.name}</p><p className="text-xs text-indigo-700">{category.type === 'area' ? 'Khu vực / quận huyện' : category.type === 'roomType' ? `Loại phòng · ${category.normalized}` : 'Tiện ích'}</p></div><button onClick={() => deleteCategory(category)} className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-1.5 rounded-lg text-xs font-bold">Xóa</button></article>)}</>}

          {tab === 'universities' && <>
            <form onSubmit={saveUniversity} className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="text-xs font-bold text-indigo-800">Tên trường<input required minLength={2} value={universityForm.name} onChange={e => setUniversityForm({ ...universityForm, name: e.target.value })} className="mt-1 w-full border border-indigo-200 rounded-lg p-2 text-sm text-slate-900" /></label>
              <label className="text-xs font-bold text-indigo-800">Cơ sở / campus<input value={universityForm.campus} onChange={e => setUniversityForm({ ...universityForm, campus: e.target.value })} className="mt-1 w-full border border-indigo-200 rounded-lg p-2 text-sm text-slate-900" /></label>
              <label className="text-xs font-bold text-indigo-800">Tỉnh/thành<input value={universityForm.city} onChange={e => setUniversityForm({ ...universityForm, city: e.target.value })} className="mt-1 w-full border border-indigo-200 rounded-lg p-2 text-sm text-slate-900" /></label>
              <label className="text-xs font-bold text-indigo-800 sm:col-span-2">Địa chỉ<input value={universityForm.address} onChange={e => setUniversityForm({ ...universityForm, address: e.target.value })} className="mt-1 w-full border border-indigo-200 rounded-lg p-2 text-sm text-slate-900" /></label>
              <div className="grid grid-cols-2 gap-2"><label className="text-xs font-bold text-indigo-800">Vĩ độ<input required type="number" step="any" value={universityForm.lat} onChange={e => setUniversityForm({ ...universityForm, lat: e.target.value })} className="mt-1 w-full border border-indigo-200 rounded-lg p-2 text-sm text-slate-900" /></label><label className="text-xs font-bold text-indigo-800">Kinh độ<input required type="number" step="any" value={universityForm.lng} onChange={e => setUniversityForm({ ...universityForm, lng: e.target.value })} className="mt-1 w-full border border-indigo-200 rounded-lg p-2 text-sm text-slate-900" /></label></div>
              <div className="flex gap-2 sm:col-span-2 lg:col-span-3"><button className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-xs font-bold">{universityForm.id ? 'Lưu trường' : 'Thêm trường'}</button>{universityForm.id && <button type="button" onClick={() => setUniversityForm({ id: '', name: '', campus: '', city: '', address: '', lat: '', lng: '' })} className="bg-white border border-indigo-200 text-slate-700 px-4 py-2 rounded-lg text-xs font-bold">Hủy sửa</button>}</div>
            </form>
           {items.map(university => <article key={university._id} className="border border-indigo-100 rounded-xl p-3 flex flex-wrap justify-between items-center gap-3"><div><p className="font-bold text-slate-900">{university.name}{university.campus ? ` · ${university.campus}` : ''}</p><p className="text-xs text-slate-600">{university.address} · {university.city} · {university.location?.coordinates?.[1] ?? '—'}, {university.location?.coordinates?.[0] ?? '—'} · {university.active ? 'Đang dùng' : 'Đã ẩn'}</p></div><div className="flex gap-2"><button onClick={() => editUniversity(university)} className="bg-indigo-50 border border-indigo-200 text-indigo-700 px-3 py-1.5 rounded-lg text-xs font-bold">Sửa</button><button onClick={() => deleteUniversity(university)} className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-1.5 rounded-lg text-xs font-bold">Xóa</button></div></article>)}
          </>}

          {tab === 'audit' && items.map(entry => <article key={entry._id} className="border border-indigo-100 rounded-xl p-3"><p className="font-bold text-slate-900">{entry.action} · {entry.targetType} {entry.targetId}</p><p className="text-xs text-slate-600 mt-1">Người xử lý: {entry.actor?.username || 'Tài khoản đã xóa'} · {new Date(entry.createdAt).toLocaleString('vi-VN')}</p>{entry.reason && <p className="text-sm text-slate-700 mt-1">Lý do: {entry.reason}</p>}</article>)}
          {items.length === 0 && !['categories', 'universities'].includes(tab) && <p className="text-sm text-slate-500 text-center py-8">Không có mục nào trong danh sách này.</p>}
        </div>
      </section>
    </div>
    {verificationImage && <div className="fixed inset-0 z-50 bg-indigo-950/70 flex items-center justify-center p-5" onClick={() => setVerificationImage(null)}><div className="bg-white p-5 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-auto" onClick={event => event.stopPropagation()}><div className="flex justify-between items-center mb-4"><h2 className="font-extrabold text-slate-900">Giấy tờ xác minh · {verificationImage.username}</h2><button onClick={() => setVerificationImage(null)} className="bg-rose-50 text-rose-700 px-3 py-1 rounded-lg font-bold">Đóng</button></div><img src={verificationImage.dataUrl} alt="Giấy tờ xác minh chủ trọ" className="max-h-[75vh] mx-auto rounded-xl object-contain" /></div></div>}
  </main>;
}
