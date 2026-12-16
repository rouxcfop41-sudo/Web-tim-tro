"use client";
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { apiFetch, assetUrl, responseError } from '../lib/api';

const MapComponent = dynamic(() => import('./MapComponent'), {
  ssr: false,
  loading: () => <div className="h-full w-full flex items-center justify-center bg-indigo-50 text-indigo-600 font-semibold">🗺️ Đang tải bản đồ...</div>
});

const MapPicker = dynamic(() => import('./MapPicker'), {
  ssr: false,
  loading: () => <div className="h-full w-full flex items-center justify-center bg-indigo-50">🗺️ Đang tải bản đồ...</div>
});

const DEFAULT_IMAGES = [
  "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=600&q=80"
];

const BADGE_COLORS = [
  "bg-blue-100 text-blue-700 border-blue-200",
  "bg-emerald-100 text-emerald-700 border-emerald-200",
  "bg-purple-100 text-purple-700 border-purple-200",
  "bg-amber-100 text-amber-800 border-amber-200",
  "bg-pink-100 text-pink-700 border-pink-200",
  "bg-cyan-100 text-cyan-700 border-cyan-200"
];

export default function Home() {
  const [rooms, setRooms] = useState([]);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minArea, setMinArea] = useState('');
  const [maxArea, setMaxArea] = useState('');
  const [searchText, setSearchText] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [areas, setAreas] = useState([]);
  const [amenityOptions, setAmenityOptions] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [universityId, setUniversityId] = useState('');
  const [universityRadiusKm, setUniversityRadiusKm] = useState('5');
  const [amenityFilter, setAmenityFilter] = useState('');
  const [roomTypeFilter, setRoomTypeFilter] = useState('');
  const [sort, setSort] = useState('');
  const [radiusKm, setRadiusKm] = useState('5');
  const [coordinates, setCoordinates] = useState(null);
  const [user, setUser] = useState(null);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [compareIds, setCompareIds] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [notice, setNotice] = useState('');

  const [editingRoom, setEditingRoom] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', description: '', price: '', area: '', roomType: 'room', district: '', address: '', phone: '', image: '', images: [], video: '', amenities: '' });
  const [editPosition, setEditPosition] = useState(null);

  const fetchRooms = () => {
    const params = new URLSearchParams();
    if (minPrice) params.append('minPrice', minPrice);
    if (maxPrice) params.append('maxPrice', maxPrice);
    if (minArea) params.append('minArea', minArea);
    if (maxArea) params.append('maxArea', maxArea);
    if (searchText.trim()) params.append('q', searchText.trim());
    if (districtFilter.trim()) params.append('district', districtFilter.trim());
    if (amenityFilter.trim()) params.append('amenities', amenityFilter.split(',').map(x => x.trim()).filter(Boolean).join(','));
    if (roomTypeFilter) params.append('roomType', roomTypeFilter);
    if (sort) params.append('sort', sort);
    if (universityId) {
      params.append('universityId', universityId);
      params.append('universityRadiusKm', universityRadiusKm);
    }
    if (coordinates) {
      params.append('lat', coordinates[0]);
      params.append('lng', coordinates[1]);
      params.append('radiusKm', radiusKm);
    }

    apiFetch(`/api/rooms?${params.toString()}`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setRooms(data);
        }
      })
      .catch(err => console.error("Lỗi tải dữ liệu:", err));
  };

  useEffect(() => {
    try {
      const loggedUser = JSON.parse(localStorage.getItem('user') || 'null');
      // Đọc phiên client-side sau hydration để tránh lệch giao diện SSR.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (loggedUser) setUser(loggedUser);
    } catch { localStorage.removeItem('user'); }
    try { const saved = JSON.parse(localStorage.getItem('compareRooms') || '[]'); setCompareIds(Array.isArray(saved) ? saved.slice(0, 3) : []); } catch { /* ignore stale compare data */ }
    if (localStorage.getItem('token')) {
      apiFetch('/api/favorites').then(res => res.ok ? res.json() : []).then(items => setFavoriteIds(items.map(room => room._id))).catch(() => {});
    }
    apiFetch('/api/categories?type=area').then(res => res.ok ? res.json() : []).then(setAreas).catch(() => {});
    apiFetch('/api/categories?type=amenity').then(res => res.ok ? res.json() : []).then(setAmenityOptions).catch(() => {});
    apiFetch('/api/categories?type=roomType').then(res => res.ok ? res.json() : []).then(setRoomTypes).catch(() => {});
    apiFetch('/api/universities').then(res => res.ok ? res.json() : []).then(setUniversities).catch(() => {});
    apiFetch('/api/rooms').then(res => res.json()).then(data => {
      if (Array.isArray(data)) setRooms(data);
    }).catch(err => console.error('Lỗi tải dữ liệu:', err));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('phone');
    setUser(null);
    setFavoriteIds([]);
    window.dispatchEvent(new Event('auth-change'));
  };

  const findNearMe = () => {
    if (!navigator.geolocation) return alert('Trình duyệt không hỗ trợ định vị.');
    navigator.geolocation.getCurrentPosition(
      position => { setCoordinates([position.coords.latitude, position.coords.longitude]); setNotice('Đã lấy vị trí hiện tại. Bấm TÌM KIẾM để cập nhật phòng gần bạn.'); },
      () => alert('Không lấy được vị trí. Hãy cho phép trình duyệt truy cập vị trí.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const toggleFavorite = async (roomId) => {
    if (!user) return alert('Đăng nhập để lưu phòng yêu thích.');
    const isSaved = favoriteIds.includes(roomId);
    const res = await apiFetch(`/api/favorites/${roomId}`, { method: isSaved ? 'DELETE' : 'PUT' });
    if (!res.ok) return alert(await responseError(res));
    setFavoriteIds(current => isSaved ? current.filter(id => id !== roomId) : [...current, roomId]);
  };

  const toggleCompare = (roomId) => {
    const next = compareIds.includes(roomId)
      ? compareIds.filter(id => id !== roomId)
      : compareIds.length < 3 ? [...compareIds, roomId] : null;
    if (!next) return alert('Bạn chỉ có thể so sánh tối đa 3 phòng.');
    localStorage.setItem('compareRooms', JSON.stringify(next));
    setCompareIds(next);
  };

  const uploadEditImage = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    if (editForm.images.length + files.length > 12) return alert('Mỗi tin đăng được tối đa 12 ảnh.');
    if (files.some(file => file.size > 5 * 1024 * 1024)) return alert('Mỗi ảnh phải nhỏ hơn 5 MB.');
    try {
      const uploaded = await Promise.all(files.map(async file => {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file);
        });
        const res = await apiFetch('/api/uploads', { method: 'POST', body: JSON.stringify({ dataUrl }) });
        if (!res.ok) throw new Error(await responseError(res));
        return (await res.json()).url;
      }));
      setEditForm(current => ({ ...current, images: [...current.images, ...uploaded].slice(0, 12) }));
    } catch (error) { alert(error.message || 'Không tải được ảnh.'); }
    finally { event.target.value = ''; }
  };

  const uploadEditVideo = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return alert('Video phải nhỏ hơn 20 MB.');
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file);
      });
      const res = await apiFetch('/api/uploads', { method: 'POST', body: JSON.stringify({ dataUrl }) });
      if (!res.ok) throw new Error(await responseError(res));
      const data = await res.json();
      setEditForm(current => ({ ...current, video: data.url }));
    } catch (error) { alert(error.message || 'Không tải được video.'); }
    finally { event.target.value = ''; }
  };

  const handleDelete = async (id, title) => {
    if (!user) return alert("Vui lòng đăng nhập để thực hiện tính năng này!");
    if (!window.confirm(`Bạn có chắc chắn muốn xóa "${title}" không?`)) return;

    try {
      const res = await apiFetch(`/api/rooms/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) fetchRooms();
    } catch (error) {
      console.error("Lỗi khi xóa:", error);
    }
  };

  const openEditModal = (room) => {
    if (!user) return alert("Vui lòng đăng nhập để sửa thông tin phòng!");
    setEditingRoom(room);
    setEditForm({
      title: room.title,
      description: room.description || '',
      price: room.price,
      area: room.area,
      roomType: room.roomType || 'room',
      district: room.district || '',
      address: room.address,
      phone: room.phone || '',
      image: room.image || '',
      images: (room.images || []).filter(url => url !== (room.image || defaultImg)),
      video: room.video || '',
      amenities: room.amenities ? room.amenities.join(', ') : ''
    });
    if (room.location && room.location.coordinates) {
      setEditPosition([room.location.coordinates[1], room.location.coordinates[0]]);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editPosition) return alert("Vui lòng chọn vị trí trên bản đồ!");

    const updatedData = {
      title: editForm.title,
      description: editForm.description,
      price: Number(editForm.price),
      area: Number(editForm.area),
      roomType: editForm.roomType,
      district: editForm.district,
      address: editForm.address,
      phone: editForm.phone || 'Chưa cập nhật',
      image: editForm.image || editForm.images[0] || '',
      images: [...new Set([editForm.image, ...editForm.images].filter(Boolean))].slice(0, 12),
      video: editForm.video,
      amenities: editForm.amenities ? editForm.amenities.split(',').map(item => item.trim()) : [],
      location: {
        type: "Point",
        coordinates: [editPosition[1], editPosition[0]]
      }
    };

    try {
      const res = await apiFetch(`/api/rooms/${editingRoom._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedData)
      });
      if (res.ok) {
        setEditingRoom(null);
        setNotice('Tin đã được cập nhật và chuyển sang trạng thái chờ duyệt.');
        fetchRooms();
      } else {
        alert(await responseError(res));
      }
    } catch (error) {
      console.error("Lỗi khi cập nhật:", error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50">
      <div className="flex flex-col h-screen max-w-[1440px] mx-auto p-4 gap-4">
        
        {/* Header */}
        <header className="flex justify-between items-center bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 px-6 py-4 rounded-2xl shadow-lg text-white shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="bg-white/20 backdrop-blur-sm p-2.5 rounded-xl text-2xl shadow-inner">🏡</div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight drop-shadow-sm">Bản Đồ Phòng Trọ Thông Minh</h1>
              <p className="text-xs text-indigo-100 font-medium">Khám phá & Quản lý không gian sống lý tưởng tại Hà Nội</p>
            </div>
          </div>

          <div>
            {user ? (
              <div className="flex flex-wrap items-center justify-end gap-2 bg-white/10 px-4 py-2 rounded-2xl backdrop-blur-sm border border-white/20">
                <span className="text-xs font-bold">👤 Chào, {user.username}</span>
                {['landlord', 'admin'].includes(user.role) && <Link href="/add" className="bg-amber-400 hover:bg-amber-500 text-slate-950 px-3.5 py-1.5 rounded-xl font-extrabold text-xs shadow-md transition-all">＋ Đăng tin</Link>}
                <Link href="/favorites" className="bg-white/20 hover:bg-white/30 text-white px-3 py-1.5 rounded-xl text-xs font-bold">♥ Yêu thích</Link>
                <Link href="/messages" className="bg-white/20 hover:bg-white/30 text-white px-3 py-1.5 rounded-xl text-xs font-bold">Tin nhắn</Link>
                <Link href="/account" className="bg-white/20 hover:bg-white/30 text-white px-3 py-1.5 rounded-xl text-xs font-bold">Tài khoản</Link>
                {['admin', 'staff'].includes(user.role) && <Link href="/admin" className="bg-amber-400 hover:bg-amber-500 text-slate-950 px-3 py-1.5 rounded-xl text-xs font-extrabold">Quản trị</Link>}
                <button onClick={handleLogout} className="bg-rose-500 hover:bg-rose-600 text-white px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer">
                  Đăng xuất
                </button>
              </div>
            ) : (
              <div className="flex gap-2.5">
                <Link href="/login" className="bg-white/20 hover:bg-white/30 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all">
                  Đăng nhập
                </Link>
                <Link href="/register" className="bg-amber-400 hover:bg-amber-500 text-slate-950 px-4 py-2 rounded-xl text-sm font-extrabold shadow-md transition-all">
                  Đăng ký
                </Link>
                <Link href="/admin/login" className="bg-white/10 hover:bg-white/20 text-white px-3 py-2 rounded-xl text-xs font-bold transition-all border border-white/20">
                  Quản trị
                </Link>
              </div>
            )}
          </div>
        </header>

        {notice && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2 rounded-xl text-sm font-semibold">{notice}<button className="ml-3 font-bold" onClick={() => setNotice('')}>×</button></div>}
        
        {/* Thanh công cụ lọc */}
        <div className="bg-white/90 backdrop-blur-md px-6 py-3.5 rounded-2xl shadow-md border border-indigo-100 flex flex-wrap gap-4 items-end shrink-0">
          <div>
            <label className="block text-xs font-bold text-indigo-700 mb-1">💰 Giá từ (VNĐ)</label>
            <input type="number" className="border-2 border-indigo-100 bg-indigo-50/40 px-3 py-2 rounded-xl w-36 text-sm focus:outline-none focus:border-indigo-500 text-slate-900" placeholder="VD: 2000000"
              value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-bold text-indigo-700 mb-1">💰 Đến giá (VNĐ)</label>
            <input type="number" className="border-2 border-indigo-100 bg-indigo-50/40 px-3 py-2 rounded-xl w-36 text-sm focus:outline-none focus:border-indigo-500 text-slate-900" placeholder="VD: 5000000"
              value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-bold text-purple-700 mb-1">📐 Diện tích từ (m²)</label>
            <input type="number" className="border-2 border-purple-100 bg-purple-50/40 px-3 py-2 rounded-xl w-32 text-sm focus:outline-none focus:border-purple-500 text-slate-900" placeholder="VD: 15"
              value={minArea} onChange={(e) => setMinArea(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-bold text-purple-700 mb-1">📐 Đến (m²)</label>
            <input type="number" className="border-2 border-purple-100 bg-purple-50/40 px-3 py-2 rounded-xl w-32 text-sm focus:outline-none focus:border-purple-500 text-slate-900" placeholder="VD: 40"
              value={maxArea} onChange={(e) => setMaxArea(e.target.value)} />
          </div>
          <details className="w-full">
            <summary className="cursor-pointer text-xs font-extrabold text-indigo-700 hover:text-indigo-900 py-1">⌄ Bộ lọc nâng cao: khu vực, tiện ích, loại phòng, khoảng cách và sắp xếp</summary>
            <div className="flex flex-wrap gap-4 items-end pt-2">
          <div className="min-w-48 flex-1">
            <label className="block text-xs font-bold text-indigo-700 mb-1">📍 Khu vực / từ khóa</label>
            <input type="text" className="w-full border-2 border-indigo-100 bg-indigo-50/40 px-3 py-2 rounded-xl text-sm focus:outline-none focus:border-indigo-500 text-slate-900" placeholder="Tên phòng hoặc địa chỉ..." value={searchText} onChange={e => setSearchText(e.target.value)} />
          </div>
          <div className="min-w-36">
            <label className="block text-xs font-bold text-indigo-700 mb-1">Quận / khu vực</label>
            <input list="search-area-options" type="text" className="w-full border-2 border-indigo-100 bg-indigo-50/40 px-3 py-2 rounded-xl text-sm text-slate-900" value={districtFilter} onChange={e => setDistrictFilter(e.target.value)} placeholder="Chọn hoặc nhập" />
            <datalist id="search-area-options">{areas.map(area => <option key={area._id} value={area.name} />)}</datalist>
          </div>
          <div className="min-w-40">
            <label className="block text-xs font-bold text-indigo-700 mb-1">✨ Tiện ích (cách nhau dấu phẩy)</label>
            <input list="amenity-search-options" type="text" className="w-full border-2 border-indigo-100 bg-indigo-50/40 px-3 py-2 rounded-xl text-sm focus:outline-none focus:border-indigo-500 text-slate-900" placeholder="Wifi, điều hòa..." value={amenityFilter} onChange={e => setAmenityFilter(e.target.value)} />
            <datalist id="amenity-search-options">{amenityOptions.map(item => <option key={item._id} value={item.name} />)}</datalist>
          </div>
          <div>
            <label className="block text-xs font-bold text-indigo-700 mb-1">Loại phòng</label>
            <select className="border-2 border-indigo-100 bg-indigo-50/40 px-3 py-2 rounded-xl text-sm text-slate-900" value={roomTypeFilter} onChange={e => setRoomTypeFilter(e.target.value)}>
              <option value="">Tất cả</option>{roomTypes.map(type => <option key={type._id} value={type.normalized}>{type.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-indigo-700 mb-1">Sắp xếp</label>
            <select className="border-2 border-indigo-100 bg-indigo-50/40 px-3 py-2 rounded-xl text-sm text-slate-900" value={sort} onChange={e => setSort(e.target.value)}>
              <option value="">Tin nổi bật</option><option value="newest">Mới nhất</option><option value="price_asc">Giá thấp trước</option><option value="price_desc">Giá cao trước</option><option value="area_desc">Diện tích lớn</option>
            </select>
          </div>
          <div className="min-w-48 flex-1">
            <label className="block text-xs font-bold text-indigo-700 mb-1">Trường đại học gần phòng</label>
            <select className="w-full border-2 border-indigo-100 bg-indigo-50/40 px-3 py-2 rounded-xl text-sm text-slate-900" value={universityId} onChange={e => setUniversityId(e.target.value)}>
              <option value="">Không lọc theo trường</option>
              {universities.map(item => <option key={item._id} value={item._id}>{item.name}{item.campus ? ` · ${item.campus}` : ''}{item.city ? ` · ${item.city}` : ''}</option>)}
            </select>
            {universityId && <select aria-label="Bán kính quanh trường đại học" className="mt-1 border-2 border-indigo-100 bg-white px-2 py-1.5 rounded-lg text-xs text-slate-900" value={universityRadiusKm} onChange={e => setUniversityRadiusKm(e.target.value)}><option value="1">1 km</option><option value="2">2 km</option><option value="5">5 km</option><option value="10">10 km</option><option value="20">20 km</option></select>}
          </div>
          <div className="flex items-end gap-2">
            <select aria-label="Bán kính tìm kiếm" className="border-2 border-indigo-100 bg-indigo-50/40 px-2 py-2 rounded-xl text-sm text-slate-900" value={radiusKm} onChange={e => setRadiusKm(e.target.value)}>
              <option value="2">2 km</option><option value="5">5 km</option><option value="10">10 km</option><option value="20">20 km</option>
            </select>
            <button type="button" onClick={findNearMe} className="bg-white border-2 border-indigo-100 hover:border-indigo-300 text-indigo-700 px-3 py-2 rounded-xl text-xs font-bold">Gần tôi</button>
          </div>
            </div>
          </details>
          {/* Nút Lọc kết quả có đầy đủ icon và chữ TÌM KIẾM */}
          <button 
            onClick={fetchRooms} 
            style={{ backgroundColor: '#4f46e5', color: '#ffffff', fontWeight: 'bold' }}
            className="px-6 py-2.5 rounded-xl text-sm shadow-md cursor-pointer transition-all flex items-center justify-center gap-2"
          >
            <span>🔍</span>
            <span>TÌM KIẾM</span>
          </button>
          <div className="ml-auto bg-gradient-to-r from-pink-100 to-purple-100 border border-purple-200 px-4 py-2 rounded-xl text-sm text-purple-900 font-semibold self-center">
            Tìm thấy <span className="font-extrabold text-rose-600 text-base">{rooms.length}</span> phòng
          </div>
        </div>

        {/* Nội dung chính */}
        <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
          
          {/* Cột trái: Danh sách phòng */}
          <div className="w-full lg:w-[52%] max-h-[calc(100vh-240px)] overflow-y-auto pr-2 flex flex-col gap-4">
            {rooms.length === 0 ? (
              <div className="bg-white rounded-2xl p-12 text-center border-2 border-dashed border-indigo-200 text-slate-500">
                <p className="text-4xl mb-2">🏠</p>
                <p className="font-semibold text-indigo-900 text-base">Chưa có phòng trọ nào trong hệ thống</p>
                <p className="text-xs mt-1 mb-4">Hãy đăng nhập và bấm nút &quot;Đăng tin&quot; để thêm phòng trọ đầu tiên nhé!</p>
                {user ? (
                  <Link href="/add" className="inline-block bg-indigo-600 text-white px-4 py-2 rounded-xl font-bold text-xs">＋ Đăng tin ngay</Link>
                ) : (
                  <Link href="/login" className="inline-block bg-indigo-600 text-white px-4 py-2 rounded-xl font-bold text-xs">🔐 Đăng nhập để đăng tin</Link>
                )}
              </div>
            ) : (
              rooms.map((room, index) => {
                const roomImg = room.images?.[0] || (room.image && room.image.trim() !== '' ? room.image : DEFAULT_IMAGES[index % DEFAULT_IMAGES.length]);
                const ownerId = typeof room.owner === 'object' ? room.owner?._id : room.owner;
                const canManage = user && (['admin', 'staff'].includes(user.role) || String(ownerId || '') === String(user._id));

                return (
                  <div key={room._id} className="bg-white border-2 border-transparent hover:border-indigo-400 rounded-2xl shadow-md hover:shadow-xl transition-all overflow-hidden flex flex-col sm:flex-row group shrink-0">
                    <Link href={`/rooms/${room._id}`} className="sm:w-52 h-48 sm:h-auto shrink-0 relative bg-slate-100 overflow-hidden block">
                      <img src={assetUrl(roomImg)} alt={room.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" onError={(e) => { e.target.src = DEFAULT_IMAGES[0]; }} />
                      <span className="absolute top-2.5 left-2.5 bg-gradient-to-r from-rose-500 to-orange-500 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow">🔥 Đang trống</span>
                      <span className="absolute bottom-2.5 left-2.5 bg-indigo-950/80 text-amber-300 text-xs font-bold px-2.5 py-1 rounded-lg">📐 {room.area} m²</span>
                      {room.featuredUntil && new Date(room.featuredUntil) > new Date() && <span className="absolute top-2.5 right-2.5 bg-amber-400 text-amber-950 text-[11px] font-extrabold px-2.5 py-1 rounded-lg shadow">⭐ TIN VIP</span>}
                    </Link>

                    <div className="p-4 flex-1 flex flex-col justify-between bg-gradient-to-br from-white via-white to-indigo-50/40">
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <Link href={`/rooms/${room._id}`}>
                            <h2 className="text-base font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1 cursor-pointer">{room.title}</h2>
                          </Link>
                          {canManage && <div className="flex gap-1.5 shrink-0">
                            <button onClick={() => openEditModal(room)} className="bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs px-3 py-1 rounded-lg font-bold cursor-pointer">✏️ Sửa</button>
                            <button onClick={() => handleDelete(room._id, room.title)} className="bg-rose-500 hover:bg-rose-600 text-white text-xs px-3 py-1 rounded-lg font-bold cursor-pointer">🗑️ Xóa</button>
                          </div>}
                        </div>

                        {canManage && room.status === 'pending' && <span className="inline-block mt-1 bg-amber-100 text-amber-800 border border-amber-200 text-[11px] px-2 py-0.5 rounded-full font-bold">Chờ duyệt</span>}
                        {canManage && room.status === 'rejected' && <span className="inline-block mt-1 bg-rose-100 text-rose-800 border border-rose-200 text-[11px] px-2 py-0.5 rounded-full font-bold">Đã từ chối · {room.rejectionReason}</span>}

                        <div className="mt-2 inline-block bg-rose-50 border border-rose-200 px-3 py-1 rounded-lg shadow-sm">
                          <span className="font-black text-rose-600 text-base">{room.price ? room.price.toLocaleString('vi-VN') : 0} VNĐ</span>
                          <span className="text-xs text-rose-500 font-semibold"> / tháng</span>
                        </div>

                        <p className="text-slate-600 text-xs font-medium mt-2.5 flex items-center gap-1.5"><span>📍</span> {room.address}</p>
                        {Number.isFinite(room.distanceFromUniversityKm) && <p className="text-xs text-indigo-700 mt-1">🎓 Cách {room.nearUniversity}: {room.distanceFromUniversityKm} km</p>}
                        {room.owner?.username && <p className="text-[11px] text-slate-500 mt-1">Chủ trọ: <span className="font-bold text-slate-700">{room.owner.username}</span> {room.owner.verified && <span className="text-emerald-700 font-bold">· ✓ Đã xác minh</span>}</p>}
                      </div>

                      <div className="flex gap-1.5 mt-3 flex-wrap pt-2.5 border-t border-indigo-100/80">
                        {room.amenities && room.amenities.map((amenity, idx) => (
                          <span key={idx} className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${BADGE_COLORS[idx % BADGE_COLORS.length]}`}>✨ {amenity}</span>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 mt-3">
                        {room.status === 'approved' && <>
                          <button onClick={() => toggleFavorite(room._id)} className="bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 px-3 py-1.5 rounded-lg text-xs font-bold">{favoriteIds.includes(room._id) ? '♥ Đã lưu' : '♡ Yêu thích'}</button>
                          <button onClick={() => toggleCompare(room._id)} className={`border px-3 py-1.5 rounded-lg text-xs font-bold ${compareIds.includes(room._id) ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'}`}>{compareIds.includes(room._id) ? '✓ Đang so sánh' : '⇄ So sánh'}</button>
                        </>}
                        {canManage && <Link href={`/boost/${room._id}`} className="bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 px-3 py-1.5 rounded-lg text-xs font-bold">⭐ Đẩy tin</Link>}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Cột phải: Bản đồ */}
          <div className="w-full lg:w-[48%] h-[420px] lg:h-full p-1.5 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-2xl shadow-lg relative z-0">
            <div className="w-full h-full rounded-xl overflow-hidden bg-white">
              <MapComponent rooms={rooms} />
            </div>
          </div>
          
        </div>

        {compareIds.length > 0 && <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-white border border-indigo-200 shadow-xl rounded-2xl px-4 py-3 flex items-center gap-3">
          <span className="text-sm font-bold text-indigo-900">Đã chọn {compareIds.length}/3 phòng</span>
          <button onClick={() => setShowCompare(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-xs font-bold">So sánh ngay</button>
          <button onClick={() => { setCompareIds([]); localStorage.removeItem('compareRooms'); }} className="text-slate-500 hover:text-rose-600 text-xs font-bold">Xóa</button>
        </div>}

        {showCompare && <div className="fixed inset-0 bg-indigo-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setShowCompare(false)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full overflow-hidden max-h-[90vh]" onClick={event => event.stopPropagation()}>
            <div className="flex justify-between items-center px-6 py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white">
              <h2 className="text-lg font-extrabold">⇄ So sánh phòng trọ</h2>
              <button onClick={() => setShowCompare(false)} className="bg-white/20 hover:bg-rose-500 rounded-lg px-3 py-1 font-bold">✕</button>
            </div>
            <div className="overflow-auto p-5">
              <table className="w-full text-sm text-left">
                <thead><tr><th className="p-3 text-indigo-700">Tiêu chí</th>{rooms.filter(room => compareIds.includes(room._id)).map(room => <th key={room._id} className="p-3 text-indigo-900 min-w-44">{room.title}</th>)}</tr></thead>
                <tbody className="divide-y divide-indigo-100">
                  {[
                    ['Giá thuê', room => `${Number(room.price).toLocaleString('vi-VN')} VNĐ/tháng`],
                    ['Diện tích', room => `${room.area} m²`],
                    ['Loại phòng', room => roomTypes.find(type => type.normalized === room.roomType)?.name || room.roomType || 'Phòng trọ'],
                    ['Địa chỉ', room => room.address],
                    ['Tiện ích', room => (room.amenities || []).join(', ') || 'Chưa cập nhật']
                  ].map(([label, value]) => <tr key={label}><th className="p-3 text-slate-600">{label}</th>{rooms.filter(room => compareIds.includes(room._id)).map(room => <td key={room._id} className="p-3 text-slate-800">{value(room)}</td>)}</tr>)}
                </tbody>
              </table>
              {rooms.filter(room => compareIds.includes(room._id)).length < compareIds.length && <p className="mt-3 text-xs text-amber-700">Một số phòng đã bị ẩn bởi bộ lọc hiện tại. Tắt bộ lọc để xem đủ dữ liệu so sánh.</p>}
            </div>
          </div>
        </div>}

        {/* Modal Sửa */}
        {editingRoom && (
          <div className="fixed inset-0 bg-indigo-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden max-h-[92vh] flex flex-col">
              <div className="flex justify-between items-center px-6 py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white">
                <h2 className="text-xl font-extrabold">✏️ Chỉnh Sửa Thông Tin Phòng Trọ</h2>
                <button onClick={() => setEditingRoom(null)} className="bg-white/20 hover:bg-rose-500 text-white rounded-lg font-bold text-lg px-2.5 py-0.5 cursor-pointer">✕</button>
              </div>

              <div className="p-6 overflow-y-auto flex flex-col md:flex-row gap-6">
                <form onSubmit={handleUpdate} className="w-full md:w-1/2 flex flex-col gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">Tiêu đề</label>
                    <input required type="text" className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.title} onChange={e => setEditForm({...editForm, title: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">Loại phòng</label>
                    <select className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.roomType} onChange={e => setEditForm({...editForm, roomType: e.target.value})}>{roomTypes.map(type => <option key={type._id} value={type.normalized}>{type.name}</option>)}</select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">Mô tả</label>
                    <textarea rows={3} className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.description} onChange={e => setEditForm({...editForm, description: e.target.value})} />
                  </div>
                  <div className="flex gap-3">
                    <div className="w-1/2">
                      <label className="block text-xs font-bold text-slate-900 mb-1">Giá (VNĐ)</label>
                      <input required type="number" className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.price} onChange={e => setEditForm({...editForm, price: e.target.value})} />
                    </div>
                    <div className="w-1/2">
                      <label className="block text-xs font-bold text-slate-900 mb-1">Diện tích (m²)</label>
                      <input required type="number" className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.area} onChange={e => setEditForm({...editForm, area: e.target.value})} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">Địa chỉ</label>
                    <input required type="text" className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.address} onChange={e => setEditForm({...editForm, address: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">Quận / khu vực</label>
                    <input type="text" className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.district} onChange={e => setEditForm({...editForm, district: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">📞 Số điện thoại chủ trọ</label>
                    <input required type="tel" className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900 font-bold text-emerald-700" value={editForm.phone} onChange={e => setEditForm({...editForm, phone: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">Ảnh đại diện (URL)</label>
                    <input type="url" className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.image} onChange={e => setEditForm({...editForm, image: e.target.value})} />
                    <label className="block text-[11px] font-semibold text-indigo-700 mt-2">Thêm ảnh JPG/PNG/WebP (tối đa 12 ảnh, mỗi ảnh 5 MB)</label>
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={uploadEditImage} className="mt-1 w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-100 file:px-2 file:py-1.5 file:font-bold file:text-indigo-700" />
                    <div className="mt-2 flex flex-wrap gap-2">{editForm.images.map((url, index) => <div key={`${url}-${index}`} className="relative flex flex-col gap-1"><img src={assetUrl(url)} alt={`Ảnh phòng ${index + 2}`} className="h-14 w-16 rounded-lg border object-cover" /><button type="button" onClick={() => setEditForm(current => ({ ...current, image: url, images: [...current.images.filter(item => item !== url), ...(current.image ? [current.image] : [])] }))} className="text-[10px] font-bold text-indigo-700">Đặt làm đại diện</button><button type="button" onClick={() => setEditForm(current => ({ ...current, images: current.images.filter((_, i) => i !== index) }))} className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1.5 text-xs text-white">×</button></div>)}</div>
                    <label className="block text-[11px] font-semibold text-indigo-700 mt-3">Video MP4/WebM (tối đa 20 MB) hoặc liên kết</label>
                    <input type="url" className="mt-1 w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.video.startsWith('/uploads/') ? '' : editForm.video} onChange={e => setEditForm({...editForm, video: e.target.value})} placeholder="https://..." />
                    <input type="file" accept="video/mp4,video/webm" onChange={uploadEditVideo} className="mt-1 w-full text-xs text-slate-600" />
                    {editForm.video && <p className="mt-1 break-all text-xs text-emerald-700">{editForm.video}<button type="button" onClick={() => setEditForm(current => ({ ...current, video: '' }))} className="ml-2 font-bold text-rose-700 underline">Xóa</button></p>}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1">Tiện ích (phẩy)</label>
                    <input type="text" className="w-full border-2 border-indigo-100 p-2 rounded-xl text-sm text-slate-900" value={editForm.amenities} onChange={e => setEditForm({...editForm, amenities: e.target.value})} />
                  </div>

                  <div className="flex gap-3 mt-3">
                    <button type="submit" className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl font-bold text-sm cursor-pointer">💾 Lưu thay đổi</button>
                    <button type="button" onClick={() => setEditingRoom(null)} className="px-5 py-2.5 bg-slate-200 text-slate-800 rounded-xl font-bold text-sm cursor-pointer">Hủy</button>
                  </div>
                </form>

                <div className="w-full md:w-1/2 flex flex-col">
                  <label className="block text-xs font-bold mb-1 text-rose-600">* Click bản đồ để dời vị trí</label>
                  <div className="h-[320px] w-full border-2 border-indigo-200 rounded-xl overflow-hidden">
                    <MapPicker position={editPosition} setPosition={setEditPosition} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
