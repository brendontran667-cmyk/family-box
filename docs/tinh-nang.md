# TN Spa & Beauty · Tính năng và cách sử dụng

Ngày rà soát 15/12/2026, Buôn Ma Thuột, Đắk Lắk. Cấu hình kinh doanh có thể được chủ spa cập nhật sau thời điểm này.

[Đặt lịch](https://brendontran667-cmyk.github.io/family-box/) · [Quản trị](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/admin)

## Cài trên điện thoại và nhận thông báo

Mở đúng đường dẫn theo vai trò. Khách, quản trị và KTV có biểu tượng riêng. Bật thông báo trong từng ứng dụng.

1. Trên iPhone dùng Safari với iOS 16.4 trở lên, chọn Chia sẻ → Thêm vào Màn hình chính → Thêm. Nếu có tùy chọn mở dưới dạng ứng dụng web, hãy bật. Trên Android dùng Chrome, chọn ⋮ → Thêm vào màn hình chính → Cài đặt. Tên mục có thể khác tùy trình duyệt.
2. Mở biểu tượng mới và đăng nhập bằng email đã xác minh. KTV chọn **Thông báo**. Chủ spa chọn **Cài app & thông báo** trong quản trị. Khách chọn **Cài ứng dụng & thông báo** trong menu, tài khoản hoặc cuối trang.
3. Nhấn **Bật thông báo**, chọn **Cho phép**, sau đó **Gửi thông báo thử**. Kiểm tra trung tâm thông báo của máy. Việc máy chủ nhận yêu cầu chưa bảo đảm điện thoại đã hiển thị tin.
4. Để ngừng nhận, chọn **Tắt trên máy này** hoặc đăng xuất. Nếu đã từ chối quyền, mở cài đặt thông báo của hệ điều hành hoặc trình duyệt rồi cho phép lại. Chỉ bật trên thiết bị riêng.

Ứng dụng dùng Web Push và lưu tối đa 5 đăng ký gần nhất cho mỗi tài khoản khách và 5 cho mỗi hồ sơ KTV hoặc quản trị. Cần mạng để xem và thay đổi lịch. Nếu đóng hẳn trình duyệt, bật chế độ tập trung hoặc tiết kiệm pin, thông báo có thể bị trì hoãn. Mở ứng dụng để xem trạng thái hiện tại. Khi phiên hết hạn, đăng nhập lại trước khi xem chi tiết.

| Người nhận | Sự kiện gửi thông báo |
|---|---|
| Quản trị | Khách tạo, yêu cầu đổi hoặc hủy lịch, KTV phản hồi hoặc cập nhật tiến độ |
| KTV | Phân công, thay đổi, hủy và nhắc ca sắp tới |
| Khách | Đã nhận yêu cầu, duyệt hoặc từ chối, yêu cầu đổi giờ và kết quả, hủy, ghi nhận thu tiền |

Thông báo hiển thị trạng thái chung. Chạm vào thông báo để mở lịch hoặc điều phối. Khi đang chỉnh sửa, ứng dụng giữ nguyên biểu mẫu để tránh mất dữ liệu. Chưa có SMS hay Zalo. Email đăng nhập do Firebase xử lý riêng.

## Khách hàng

| Tính năng | Tình trạng sử dụng |
|---|---|
| Xem danh mục, mô tả, ảnh, giá và thời lượng | Dùng được. Có toàn thân, cổ vai gáy, chân và đá nóng. Giá riêng của tiệm được áp dụng khi chọn tiệm. |
| Đăng ký, xác nhận email, đăng nhập, đặt lại mật khẩu | Dùng được với Firebase. Có thể liên kết lịch Authenticator cũ một lần. |
| Đặt tại nhà | Có ca ở vùng trung tâm. Sau khi gửi cần chủ spa duyệt. Đặt trước 60 phút theo cấu hình. |
| Đặt tại tiệm | Có chức năng chọn tiệm và phòng trống. Cần gán KTV tại 56 Thủ Khoa Huân trước khi nhận ca. Đặt trước 15 phút. |
| Bản đồ, ghim, dùng vị trí hiện tại | Dùng được khi cho phép định vị hoặc tự ghim. 5 tâm vùng tham khảo, bán kính 4–5 km. 4 vùng ngoài trung tâm chưa được gán người. |
| Chọn KTV theo dịch vụ, ca, khu vực, điểm và số lượt đánh giá | Dùng được theo phân công. Khoảng cách đường thẳng tính từ điểm xuất phát cấu hình, chưa có GPS trực tiếp. Thiếu hồ sơ thì hiện kỹ năng. |
| Lưu dịch vụ yêu thích | Trên trình duyệt khi chưa đăng nhập, đồng bộ Firestore khi đăng nhập. |
| Xác nhận giá và điều khoản | Phải đồng ý trước khi gửi. Đơn lưu phiên bản, thời gian chấp thuận và chính sách hủy. |
| Lịch của tôi, trạng thái, đặt lại, hủy | Dùng được theo tài khoản. Lịch quá khứ hiển thị tối đa 30 ngày sau buổi. |
| Đổi lịch | Giữ giờ cũ đến khi duyệt. Giờ mới được kiểm tra lúc gửi và khi duyệt. Không tự giữ chỗ mới. |
| Phí hủy | Đơn chờ duyệt miễn phí. Đã xác nhận, trên 120 phút miễn phí, 30–120 phút dự kiến 20%, dưới 30 phút dự kiến 50%. Không tự thu. |
| Thanh toán, tip, đánh giá | Thu trực tiếp sau buổi, tip tự nguyện. Đánh giá một lần cho đơn đã ghi thu trong 30 ngày. |

## Chủ spa

| Khu vực quản trị | Tình trạng sử dụng |
|---|---|
| Điều phối | Tìm, lọc, duyệt, phân công, từ chối, hủy, duyệt hoặc từ chối đổi giờ, ghi nhận không thực hiện. Có kiểm tra trùng lịch, di chuyển, phòng và giờ làm. |
| Khu vực | Thêm, sửa, xóa, đặt tên, tâm và bán kính. Cần giữ một vùng hoạt động. |
| Dịch vụ | Thêm, sửa, xóa, ẩn, ảnh, thời lượng và giá. Hạn chế xóa khi còn lịch liên quan. |
| Spa | Tên, địa chỉ, liên hệ, phòng, dịch vụ, giá riêng, tỷ lệ chia, lịch làm, ngày nghỉ và phân công. Tại **Spa → Phân công ngay**, chọn từng người và lưu. |
| Kỹ thuật viên | Thêm, sửa, xóa, ảnh, giới thiệu, kinh nghiệm, kỹ năng, ca, khu vực, tiệm, phần chia và điểm xuất phát. Cần bổ sung thông tin thật. |
| Lịch làm việc | Ca tuần, ca theo ngày, ngày nghỉ. Đổi ca không tự hủy lịch đã xác nhận. |
| Cấu hình | Sửa thương hiệu, giờ, bước giờ, mở lịch, thời gian chờ, chia doanh thu và quy tắc hủy. Hiện mở lịch 7 ngày, bước 30 phút. |
| Giao diện | Logo, ảnh bìa, nội dung, font, màu, ảnh dịch vụ, spa và KTV, xem trước. Biểu tượng cài trên máy dùng thiết kế TN Spa riêng. |
| Doanh thu, công nợ | Ghi thu một lần, chọn bên giữ tiền, tip, chia tiền, hạn 7 ngày, xác nhận đã đối soát đủ, lọc tháng, spa, KTV, xuất CSV. Phiếu cũ thiếu người thu được loại khỏi tổng nợ. Không chuyển tiền tự động. |
| Đánh giá | Xem điểm, nhận xét theo tháng thu, spa, KTV. |
| Nhật ký | Tối đa 200 thao tác gần nhất trong 30 ngày. Chỉ chủ spa xem qua API. |
| Email lịch hẹn | Đã tích hợp Resend. Chờ cấu hình RESEND_API_KEY và RESEND_FROM trên Sites. Không ảnh hưởng email xác minh, đặt lại mật khẩu hay Web Push. |

## Ứng dụng kỹ thuật viên

1. Chủ spa mở [Quản trị → Kỹ thuật viên](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/admin?view=staff), đối chiếu và điền email riêng vào đúng hồ sơ đang hoạt động, lưu lại. KTV mở [TN KTV](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/ktv/), đăng ký và xác minh email hoặc đăng nhập bằng tài khoản đã xác minh. Xóa email để thu hồi quyền. Khi thay nhân sự hãy tạo hồ sơ mới để tách lịch và tiền.
2. Bật hoặc tắt **Sẵn sàng nhận ca** để thay đổi việc ghép lịch mới. Ca đã phân vẫn giữ nguyên.
3. Cài trên điện thoại rồi bật thông báo phân công. Thử gửi thông báo ngay trong ứng dụng.
4. Nhận ca hoặc nhập lý do từ chối để trả về danh sách chờ điều phối. Chủ spa cần phân lại hoặc báo khách.
5. Sau khi nhận ca, dùng **Gọi khách** và **Chỉ đường**. Địa chỉ nhà và số điện thoại được ẩn khi hoàn thành hoặc sau giờ kết thúc một giờ.
6. Cập nhật di chuyển, đến nơi và bắt đầu. Ca tại spa bỏ qua bước di chuyển.
7. Sau giờ kết thúc, xác nhận tiền dịch vụ và tip hoặc chọn để quầy ghi thu. Chủ spa xử lý trường hợp sai giá hoặc kết thúc sớm.
8. Xem hoa hồng, tip theo tháng thu, tiền phải nộp và chờ nhận của mọi tháng. Chủ spa xác nhận đối soát.
9. Đăng ký ca riêng, nghỉ hoặc trở về lịch tuần trong 60 ngày tới. Thay đổi có hiệu lực khi lưu, hệ thống chặn ca xung đột với lịch đã phân.
10. Hệ thống kiểm tra ca sắp đến trong vòng một giờ, khi chưa bắt đầu đi. Lời nhắc phụ thuộc tác vụ định kỳ, kết nối mạng và quyền thông báo, có thể đến trễ. Luôn kiểm tra mục **Ca làm**.

## Phạm vi hiện tại

Chưa có cổng riêng cho điều phối viên hoặc chủ tiệm đối tác. Chưa có đặt nhóm, thẻ thành viên, tích điểm, voucher, thanh toán trực tuyến hay theo dõi hành trình trực tiếp.

## Tài liệu cài đặt

WebKit mô tả yêu cầu cài lên màn hình chính và thao tác cho phép thông báo trong [Web Push trên iOS và iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
