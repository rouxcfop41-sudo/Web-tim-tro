# Phụ lục bổ sung yêu cầu dự án tìm nhà trọ

Phụ lục này bổ sung các mục chưa thấy trong hai ảnh yêu cầu đã cung cấp. Có thể ghép vào mục **3.1. Nhóm 1: Xây dựng website hỗ trợ tìm nhà trọ** của tài liệu chính.

## 1. Tìm phòng gần trường đại học

- Khách thuê có thể chọn trường hoặc cơ sở đào tạo, nhập khoảng cách tìm kiếm và xem các phòng nằm trong bán kính đó.
- Kết quả hiển thị khoảng cách tới trường đã chọn; người dùng có thể mở vị trí phòng trên bản đồ.
- Quản trị viên có thể thêm, sửa, ẩn hoặc xóa trường/cơ sở đào tạo và tọa độ tương ứng.
- **Nghiệm thu:** chọn một trường và bán kính; kết quả chỉ gồm các phòng trong phạm vi đã chọn, có thông tin khoảng cách và vị trí bản đồ.

## 2. Bộ sưu tập ảnh và video phòng trọ

- Chủ trọ có thể tải lên nhiều ảnh cho một tin, xem trước, xóa và sắp xếp ảnh đại diện.
- Tin có thể đính kèm video giới thiệu phòng bằng cách tải tệp lên hoặc cung cấp liên kết video được hỗ trợ.
- Hệ thống kiểm tra loại tệp và dung lượng: tối đa 12 ảnh JPG/PNG/WebP, mỗi ảnh 5 MB; một video MP4/WebM tối đa 20 MB. Có thể dùng liên kết HTTPS cho ảnh/video.
- Khách thuê có thể xem ảnh dạng bộ sưu tập và phát video ngay tại trang chi tiết tin.
- **Nghiệm thu:** chủ trọ tạo hoặc sửa tin với nhiều ảnh; khách thuê xem được ảnh, ảnh đại diện và video; tệp không hợp lệ bị từ chối với thông báo rõ ràng.

## 3. Thanh toán gói VIP / đẩy tin

- Trang gói dịch vụ phải hiển thị tên gói, quyền lợi, thời hạn, giá và trạng thái đơn hàng.
- Khi tạo đơn, hệ thống hiển thị mã QR/thông tin thanh toán gắn với mã đơn để khách thuê hoặc chủ trọ có thể thanh toán qua phương thức được hỗ trợ.
- Đơn hàng chỉ chuyển sang đã thanh toán sau khi nhận xác nhận hợp lệ từ đơn vị thanh toán hoặc được quản trị viên xác nhận thủ công.
- Hệ thống lưu mã giao dịch, số tiền, thời điểm, trạng thái và tin được áp dụng gói; không áp dụng một đơn thanh toán nhiều lần.
- Hỗ trợ các trạng thái tối thiểu: chờ thanh toán, đã thanh toán, hết hạn và bị từ chối. Quy trình hoàn tiền/hủy đơn cần được xác định theo nhà cung cấp thanh toán.
- **Nghiệm thu:** đơn mới có mã riêng; thanh toán thành công chỉ áp dụng quyền lợi một lần; đơn thất bại hoặc hết hạn không đẩy tin.
- **Cấu hình khi triển khai:** mã ngân hàng, số tài khoản và tên người nhận được đặt trong biến môi trường backend. Mã QR mang số tiền và mã đơn riêng, hết hạn sau 24 giờ.
- **Giới hạn tích hợp:** hiện xác nhận giao dịch thủ công trong trang quản trị. Để tự động xác nhận qua ngân hàng/ví, cần chọn nhà cung cấp và cấu hình merchant/API hoặc webhook.

## 4. Xử lý báo cáo vi phạm

- Quản trị viên có thể xem báo cáo cùng tin liên quan, người gửi, lý do và thời điểm gửi.
- Từ báo cáo, quản trị viên có thể đánh dấu đã xem, ẩn/gỡ tin vi phạm, khôi phục tin nếu xử lý nhầm và khóa tài khoản khi cần.
- Mỗi quyết định xử lý phải lưu trạng thái, lý do, người xử lý và thời điểm; chủ trọ cần thấy thông báo cùng lý do khi tin bị ẩn hoặc từ chối.
- **Nghiệm thu:** báo cáo đã xử lý không còn trong hàng chờ; tin bị ẩn không xuất hiện trong tìm kiếm công khai; lịch sử xử lý vẫn xem được trong trang quản trị.

## 5. Thống kê quản trị

- Trang quản trị hiển thị tổng số tài khoản và tin đăng, số tin mới trong khoảng thời gian được chọn, lượt xem tin và doanh thu từ đơn dịch vụ đã thanh toán.
- Có thể lọc thống kê theo khoảng ngày; doanh thu chỉ cộng đơn đã xác nhận thanh toán, không cộng đơn chờ hoặc bị từ chối.
- **Nghiệm thu:** thay đổi khoảng thời gian cập nhật đúng số liệu; tổng doanh thu khớp tổng giá trị các đơn đã thanh toán trong khoảng đó.
- **Quy ước hiện tại:** một người dùng hoặc trình duyệt được tính tối đa một lượt xem cho cùng tin trong một ngày UTC. “Tin mới” là tin tạo trong khoảng ngày đã chọn; doanh thu cộng các đơn đã xác nhận.

## 6. Thông báo và yêu cầu phi chức năng

- Hệ thống thông báo cho chủ trọ khi có tin nhắn mới, yêu cầu xem phòng, kết quả xác minh, trạng thái duyệt tin hoặc trạng thái thanh toán; khách thuê được thông báo khi lịch hẹn hoặc thanh toán thay đổi.
- Thông báo trong ứng dụng dẫn tới đúng tin, cuộc trò chuyện, lịch hẹn hoặc đơn hàng; có thể đánh dấu đã đọc. Email/SMS chưa được tích hợp.
- Giấy tờ CCCD được mã hóa, chỉ quản trị viên mới xem được, thao tác xem và quyết định xác minh được ghi lịch sử. Tệp bị xóa sau khi được duyệt hoặc từ chối.
- Các trang chính phải dùng được trên điện thoại và máy tính; biểu mẫu cần báo lỗi dễ hiểu và không làm mất dữ liệu người dùng đã nhập khi gặp lỗi tạm thời.
- **Nghiệm thu:** mỗi sự kiện nêu trên tạo đúng thông báo cho đúng vai trò; người không có quyền không xem được giấy tờ xác minh; các luồng tìm kiếm, đăng tin, thanh toán và quản trị dùng được trên màn hình nhỏ.

