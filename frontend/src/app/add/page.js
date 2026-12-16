"use client";
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { apiFetch, assetUrl, responseError } from '../../lib/api';

const MapPicker = dynamic(() => import('../MapPicker'), {
  ssr: false,
  loading: () => <div className="h-full w-full flex items-center justify-center bg-indigo-50">🗺️ Đang tải bản đồ...</div>
});

export default function AddRoom() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [area, setArea] = useState('');
  const [roomType, setRoomType] = useState('room');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [areas, setAreas] = useState([]);
  const [amenityOptions, setAmenityOptions] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [phone, setPhone] = useState(''); // Ô nhập số điện thoại chủ trọ
  const [image, setImage] = useState('');
  const [images, setImages] = useState([]);
  const [video, setVideo] = useState('');
  const [uploading, setUploading] = useState(false);
  const [amenities, setAmenities] = useState('');
  const [position, setPosition] = useState([21.0285, 105.8542]);

  useEffect(() => {
    let user = null;
    try { user = JSON.parse(localStorage.getItem('user') || 'null'); } catch { /* old local session */ }
    if (!localStorage.getItem('token') || !user || !['landlord', 'admin'].includes(user.role)) {
      alert("Vui lòng đăng nhập để đăng tin phòng trọ!");
      router.push(user ? '/' : '/login');
    }
    apiFetch('/api/categories?type=area').then(res => res.ok ? res.json() : []).then(setAreas).catch(() => {});
    apiFetch('/api/categories?type=amenity').then(res => res.ok ? res.json() : []).then(setAmenityOptions).catch(() => {});
    apiFetch('/api/categories?type=roomType').then(res => res.ok ? res.json() : []).then(setRoomTypes).catch(() => {});
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!position) return alert("Vui lòng chọn vị trí phòng trên bản đồ!");

    const newRoom = {
      title,
      description,
      price: Number(price),
      area: Number(area),
      roomType,
      address,
      district,
      phone: phone || "Chưa cập nhật", // Gửi số điện thoại do bạn nhập lên server
      image: image || images[0] || '',
      images: [...new Set([image, ...images].filter(Boolean))].slice(0, 12),
      video,
      amenities: amenities ? amenities.split(',').map(item => item.trim()) : [],
      location: {
        type: "Point",
        coordinates: [position[1], position[0]]
      }
    };

    try {
      const res = await apiFetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRoom)
      });

      if (res.ok) {
        alert("Tin đã gửi và đang chờ quản trị viên duyệt.");
        router.push('/');
      } else {
        alert(await responseError(res, "Có lỗi xảy ra khi đăng tin!"));
      }
    } catch (err) {
      console.error(err);
      alert("Lỗi kết nối đến server!");
    }
  };

  const handleImageUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    if (images.length + files.length + (image ? 1 : 0) > 12) return alert('Mỗi tin đăng được tối đa 12 ảnh.');
    if (files.some(file => file.size > 5 * 1024 * 1024)) return alert('Mỗi ảnh phải nhỏ hơn 5 MB.');
    setUploading(true);
    try {
      const uploaded = await Promise.all(files.map(async file => {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const res = await apiFetch('/api/uploads', { method: 'POST', body: JSON.stringify({ dataUrl }) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không tải được ảnh.');
        return data.url;
      }));
      setImages(current => [...current, ...uploaded].slice(0, 12));
    } catch (error) {
      alert(error.message || 'Không tải được ảnh.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleVideoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return alert('Video phải nhỏ hơn 20 MB.');
    setUploading(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file);
      });
      const res = await apiFetch('/api/uploads', { method: 'POST', body: JSON.stringify({ dataUrl }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không tải được video.');
      setVideo(data.url);
    } catch (error) {
      alert(error.message || 'Không tải được video.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-6">
      <div className="max-w-4xl mx-auto bg-white rounded-3xl shadow-xl overflow-hidden border border-indigo-100">
        
        <div className="flex justify-between items-center px-8 py-5 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white">
          <h1 className="text-xl font-extrabold flex items-center gap-2"><span>🏡</span> Đăng Tin Phòng Trọ Mới</h1>
          <Link href="/" className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-xl text-xs font-bold transition-all">
            ← Về trang chủ
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="p-8 flex flex-col md:grid md:grid-cols-2 gap-8">
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">📝 Tiêu đề phòng trọ</label>
              <input required type="text" className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="VD: Phòng trọ khép kín..."
                value={title} onChange={e => setTitle(e.target.value)} />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">Loại hình phòng</label>
              <select className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" value={roomType} onChange={e => setRoomType(e.target.value)}>
                {roomTypes.map(type => <option key={type._id} value={type.normalized}>{type.name}</option>)}
              </select>
            </div>

            <div className="flex gap-4">
              <div className="w-1/2">
                <label className="block text-xs font-bold text-slate-900 mb-1">💰 Giá phòng (VNĐ)</label>
                <input required type="number" className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="VD: 3000000"
                  value={price} onChange={e => setPrice(e.target.value)} />
              </div>
              <div className="w-1/2">
                <label className="block text-xs font-bold text-slate-900 mb-1">📐 Diện tích (m²)</label>
                <input required type="number" className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="VD: 25"
                  value={area} onChange={e => setArea(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">📍 Địa chỉ chi tiết</label>
              <input required type="text" className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="VD: Cầu Giấy, Hà Nội..."
                value={address} onChange={e => setAddress(e.target.value)} />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">Khu vực / quận huyện</label>
              <input list="room-district-options" type="text" className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="VD: Cầu Giấy" value={district} onChange={e => setDistrict(e.target.value)} />
              <datalist id="room-district-options">{areas.map(area => <option key={area._id} value={area.name} />)}</datalist>
            </div>

            {/* Ô nhập trực tiếp số điện thoại chủ trọ */}
            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">📞 Số điện thoại liên hệ chủ trọ</label>
              <input required type="tel" className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none font-bold text-emerald-700" placeholder="VD: 0988123456"
                value={phone} onChange={e => setPhone(e.target.value)} />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">Mô tả phòng</label>
              <textarea rows={3} className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="Mô tả thêm về phòng, chi phí và điều kiện thuê..." value={description} onChange={e => setDescription(e.target.value)} />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">🖼️ Link ảnh đại diện (URL, nếu có)</label>
              <input type="text" className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="Để trống nếu muốn lấy ảnh mẫu"
                value={image} onChange={e => setImage(e.target.value)} />
              <label className="mt-2 block text-xs font-semibold text-indigo-700">Tải thêm tối đa 12 ảnh (JPG, PNG, WebP · mỗi ảnh tối đa 5 MB)</label>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleImageUpload} className="mt-1 w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-100 file:px-3 file:py-2 file:font-bold file:text-indigo-700" />
              {(image || images.length > 0) && <div className="mt-2 flex flex-wrap gap-2">{[image, ...images].filter(Boolean).map((url, index) => <div key={`${url}-${index}`} className="relative flex flex-col gap-1"><img src={assetUrl(url)} alt={`Ảnh phòng ${index + 1}`} className="h-16 w-20 rounded-lg border object-cover" /><button type="button" onClick={() => { if (url !== image) setImages(current => [...(image ? [image] : []), ...current.filter(item => item !== url)]); setImage(url); }} className="text-[10px] font-bold text-indigo-700">{url === image ? 'Ảnh đại diện' : 'Đặt làm đại diện'}</button><button type="button" aria-label="Xóa ảnh" onClick={() => index === 0 && image ? setImage('') : setImages(current => current.filter((_, i) => i !== (image ? index - 1 : index)))} className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1.5 text-xs text-white">×</button></div>)}</div>}
              <label className="mt-3 block text-xs font-semibold text-indigo-700">Video giới thiệu (MP4/WebM · tối đa 20 MB) hoặc dán liên kết</label>
              <input type="url" value={video.startsWith('/uploads/') ? '' : video} onChange={e => setVideo(e.target.value)} className="mt-1 w-full border-2 border-indigo-100 bg-indigo-50/30 p-2 rounded-xl text-sm text-slate-900" placeholder="https://..." />
              <input type="file" accept="video/mp4,video/webm" onChange={handleVideoUpload} className="mt-1 w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-100 file:px-3 file:py-2 file:font-bold file:text-indigo-700" />
              {video && <p className="mt-1 break-all text-xs text-emerald-700">Video đã chọn: {video}<button type="button" onClick={() => setVideo('')} className="ml-2 font-bold text-rose-700 underline">Xóa</button></p>}
              {uploading && <p className="mt-1 text-xs text-indigo-600">Đang tải ảnh...</p>}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">✨ Tiện ích (Cách nhau bằng dấu phẩy)</label>
              <input list="room-amenity-options" type="text" className="w-full border-2 border-indigo-100 bg-indigo-50/30 p-3 rounded-xl text-sm text-slate-900 focus:border-indigo-500 focus:outline-none" placeholder="VD: Điều hòa, Nóng lạnh"
                value={amenities} onChange={e => setAmenities(e.target.value)} />
              <datalist id="room-amenity-options">{amenityOptions.map(item => <option key={item._id} value={item.name} />)}</datalist>
            </div>

            <button 
              type="submit" 
              style={{ backgroundColor: '#4f46e5', color: '#ffffff', fontWeight: 'bold' }}
              className="mt-2 w-full py-3.5 rounded-xl text-sm shadow-md cursor-pointer transition-all flex items-center justify-center gap-2"
            >
              <span>🚀</span>
              <span>ĐĂNG TIN NGAY</span>
            </button>
          </div>

          <div className="flex flex-col">
            <label className="block text-xs font-bold text-rose-600 mb-1">🗺️ Click chọn vị trí chính xác trên bản đồ</label>
            <div className="h-[450px] w-full border-2 border-indigo-200 rounded-2xl overflow-hidden shadow-inner">
              <MapPicker position={position} setPosition={setPosition} />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
