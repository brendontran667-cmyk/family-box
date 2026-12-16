# Sổ trực mở thử tại Buôn Ma Thuột

Chủ spa chốt người trực chính, người thay thế, số điện thoại nhận lịch và giờ trực mỗi ngày. Mục tiêu ban đầu là phản hồi trong 15 phút trong giờ mở cửa. Đơn ngoài giờ được nhận bàn giao khi mở cửa. Bấm “Chờ duyệt” trong bộ lọc trạng thái để xem cả các ngày sau.

## Trước khi bật nhận lịch

1. Trong quản trị, kiểm tra số liên hệ, giờ mở cửa, ngày nghỉ và trạng thái nhận lịch. Chọn một khu vực tại nhà và một tiệm đã xác minh. Nhập địa chỉ thật, kiểm tra ghim, phòng, giá từng thời lượng, kỹ năng, email và ca làm của người thực sự trực. Ghi ngày và người xác nhận trong bảng nghiệm thu.
2. Dùng ba tài khoản riêng. Trên iPhone và Android cài ứng dụng, bật thông báo, đóng ứng dụng rồi thử đơn mới, giao ca, đổi giờ, hủy và tin nhắn. Nếu bật Resend, kiểm tra hộp thư nhận. Đánh dấu riêng từng sự kiện theo từng thiết bị. Khi không nhận được, trực màn hình điều phối và gọi tới số trên đơn.
3. Đặt hai ca thử đã thống nhất với spa, một tại nhà và một tại tiệm. Kiểm tra giá ở phiếu khách và điều phối. Thử hai yêu cầu cùng giờ khi chỉ còn một KTV/phòng. Chỉ một lịch được xác nhận. Ghi mã đơn thử, dùng tài khoản thử và không chuyển tiền.
4. Khi phục vụ tại nhà, gọi xác nhận lối vào và địa chỉ trước khi đi. KTV chủ động bật chia sẻ. Kiểm tra khách khác và KTV khác không xem được bản đồ, điểm di chuyển biến mất khi đến nơi. Nếu mất mạng, gọi điều phối, thống nhất điểm hẹn rồi tải lại trạng thái trước khi thao tác tiếp.
5. Thử đổi giờ và hủy. Nếu khách vắng, ghi lý do, gọi khách và báo người trực trước khi giải phóng ca. Không ghi nhận dịch vụ đã hoàn thành cho ca không thực hiện.

## Cuối ca trực

Đối chiếu mã đơn, tiền dịch vụ, tip, người thực thu và phiếu ghi thu. Với ca thu tại quầy, KTV đánh dấu chờ quầy thu. Quầy chỉ ghi thu khi đã nhận tiền. Nếu lệch, đối chiếu phiếu và số tiền người giữ bàn giao trước khi đánh dấu đối soát. Liệt kê các đơn chưa thu và các đơn cần đổi người vào sổ bàn giao. Tổng kết bốn chỉ số hằng ngày trong tab Tuần mở thử.

## Khi website hoặc tài khoản quản trị gặp sự cố

Chủ spa giữ quyền khôi phục Firebase, GitHub và Sites, lưu mã khôi phục trong kho bí mật của spa. Dùng số trực đã xác nhận để nhận yêu cầu tạm, ghi mã, giờ và trạng thái trong sổ riêng hạn chế truy cập. Sau khi hệ thống hoạt động, tìm đơn theo mã trước khi nhập lại. Đối chiếu các ca đang phục vụ trước khi mở nhận lịch.

Chủ sở hữu Firebase chốt ngân sách và nơi lưu trước khi bật sao lưu định kỳ. Đề xuất sao lưu Firestore hằng ngày, kiểm tra kết quả mỗi sáng và diễn tập khôi phục mỗi tháng vào cơ sở dữ liệu riêng hạn chế truy cập. So sánh một lịch, một phiếu thu, cấu hình và liên kết ảnh. Kiểm tra riêng phương án phục hồi quyền Firebase Auth và bí mật Sites. Chỉ ghi “đã phục hồi” sau khi có biên bản thử. Khi lỗi do phát hành, dùng phiên bản Sites từng chạy tốt và bản GitHub Pages tương thích, rồi kiểm tra đăng nhập và đặt lịch thử trước khi mở lại.
