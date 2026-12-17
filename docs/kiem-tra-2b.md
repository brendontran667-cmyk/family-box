# Nghiệm thu 2B trên hai điện thoại

Chỉ thử với người đã đồng ý. Dùng tài khoản khách riêng khi kiểm tra phía khách. Không ghi thu giả, không lưu tọa độ, số điện thoại hay mã đăng nhập vào Sheet.

## Trước ca

- Máy chủ nền tảng mở [trang khách](https://tn-spa-bmt-667.web.app/). Máy Thảo Thảo mở [TN KTV](https://tn-spa-bmt-667.web.app/ktv/). Trên iPhone dùng Safari → Chia sẻ → Thêm vào Màn hình chính. Trên Android dùng menu Chrome → Cài đặt ứng dụng.
- Mở từ biểu tượng. Kiểm tra đúng vai trò, dòng “Đang chạy từ màn hình chính”, vùng tai thỏ và nút cuối trang. Bật ghi nhớ, đóng hẳn và mở lại, sau đó đăng xuất và xác nhận không còn xem được lịch. Đăng nhập lại và bật thông báo.
- Ở [quản trị](https://tn-spa-bmt-667.web.app/admin), vào Kỹ thuật viên → Phân vùng và kiểm tra nhân sự. Lọc dịch vụ rồi mở hồ sơ để thử chia tiền và ghim điểm đi. Vào Khu vực để thử điểm khách trong và ngoài bán kính. Không lưu thông số thử. Khi thay email, kiểm tra ca còn mở và bật lại thông báo ở máy mới.

## Một ca tại nhà có giám sát

1. Khách cấp quyền GPS, so sánh độ chính xác và ghim. Thử từ chối quyền, nhập địa chỉ hoặc ghim thủ công. Chọn lịch trước hơn 60 phút để có thời gian kiểm tra nhắc ca.
2. Chủ nền tảng phân công Thảo Thảo làm KTV chính. Khi ứng dụng đóng, chạm thông báo và đối chiếu mã ca. Nhận ca rồi thử mở trình gọi và bản đồ. Không bấm gọi nếu chưa thống nhất.
3. Khi còn dưới 60 phút, giữ trạng thái đã nhận cho tới lượt quét. Đối chiếu nhật ký với thông báo trên máy đang mở. Kiểm tra không nhận lặp. Nhật ký Firebase chỉ xác nhận tiếp nhận yêu cầu gửi.
4. Khi bắt đầu đi, KTV mở bản đồ và chủ động chia sẻ. Khách và quản trị kiểm tra đúng ca. Dừng gửi hoặc chuyển ứng dụng, kiểm tra điểm KTV biến mất sau lần làm mới hoặc tối đa 2 phút kể từ lần gửi cuối. Khi đến nơi hoặc hết ca, kiểm tra không còn vị trí di chuyển. Sau ca kiểm tra số điện thoại và chỉ đường đã ẩn.

## Một lịch tại tiệm đã thu thực tế

Khách chọn ngày nhắc đặt lại trong vòng 30 ngày. Khi nhận tin, xác nhận mở đúng tiệm và lịch cũ. Với lịch khác đã đặt lại hoặc hủy nhắc, đối chiếu không có tin trùng. Ghi ngày, hệ điều hành và kết quả từng mục vào Sheet.
