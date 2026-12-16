import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Cấu hình fix lỗi mất icon mặc định của Leaflet trong Next.js
const customIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

export default function MapComponent({ rooms, onSelectRoom }) {
  // Tọa độ trung tâm Hà Nội
  const center = [21.0285, 105.8542];

  return (
    <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%', zIndex: 0 }}>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      
      {rooms.map((room) => {
        // Mongoose lưu [Kinh độ, Vĩ độ], Leaflet cần [Vĩ độ, Kinh độ]
        const lat = room.location.coordinates[1];
        const lng = room.location.coordinates[0];

        return (
          <Marker key={room._id} position={[lat, lng]} icon={customIcon} eventHandlers={{ click: () => onSelectRoom?.(room) }}>
            <Popup>
              <div className="min-w-[150px]">
                <h3 className="font-bold text-blue-700 text-sm mb-1">{room.title}</h3>
                <p className="text-red-600 font-bold text-sm mb-1">{room.price.toLocaleString('vi-VN')} đ</p>
                <p className="text-gray-600 text-xs">{room.address}</p>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
