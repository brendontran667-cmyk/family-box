# FamilyBox

[Đặt lịch](https://brendontran667-cmyk.github.io/family-box/) · [Duyệt đơn dành cho chủ sở hữu](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/admin)

Khách có thể gửi yêu cầu massage tại nhà hoặc tại spa ở Quận 1, Quận 3 và Bình Thạnh, TP.HCM. Đơn được lưu vào Cloudflare D1 và **chờ duyệt**. Giờ hiển thị là giờ mong muốn. Giá cần được đối soát với đối tác. Chưa có thanh toán trực tuyến, gửi SMS hay thông báo tự động.

## Đặt lịch

1. Chọn hình thức, dịch vụ, khu vực, ngày và giờ trong 7 ngày tới theo giờ Việt Nam. Đặt trước tối thiểu 60 phút tại nhà hoặc 15 phút tại spa.
2. Lần đầu chọn **Tạo tài khoản**. Quét QR trong vòng 10 phút bằng ứng dụng Authenticator. Nếu dùng cùng điện thoại, nhập khóa thiết lập theo thời gian và đặt tên tài khoản theo mã FamilyBox. Không chia sẻ mã QR hay khóa. Chưa có chức năng khôi phục nếu mất ứng dụng.
3. Nhập OTP 6 số. Khi đăng nhập lại, lấy mã tài khoản 16 ký tự trong Authenticator và nhập OTP mới.
4. Nhập họ tên và số điện thoại liên hệ. Nếu đặt tại nhà, nhập địa chỉ và tùy chọn ghim bản đồ. Định vị chỉ chạy khi bấm nút. Các ô bản đồ khu vực đang xem do [OpenStreetMap](https://www.openstreetmap.org/copyright) cung cấp.
5. Mở **Lịch hẹn của tôi** để tải lại trạng thái, hủy hoặc đặt lại. Đơn chờ duyệt được hủy miễn phí. Với lịch đã xác nhận, phí hủy hiển thị chỉ là dự kiến, hệ thống không trừ tiền.

## Điều phối

Đăng nhập [trang duyệt](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/admin) bằng tài khoản ChatGPT sở hữu Sites. Bấm **Tải lại** để xem đơn sắp tới, gọi xác minh số điện thoại, đối chiếu khu vực, giá và ca làm. OTP xác thực tài khoản Authenticator, số điện thoại do khách tự khai. Khi duyệt, điền tên kỹ thuật viên và, với đơn tại tiệm, tên kèm địa chỉ spa. Khách xem kết quả trong lịch hẹn. Đơn quá giờ sẽ không thể duyệt.

Dùng cách viết nhất quán cho cùng một kỹ thuật viên và cùng một tiệm. Khi duyệt, máy chủ so khớp tên, kiểm tra trùng lịch và dự phòng 45 phút nếu cần di chuyển, 15 phút tại spa. Hiện mỗi địa chỉ spa được tính là một phòng. Việc kiểm tra ca và đối tác vẫn do người duyệt thực hiện. Chưa có danh bạ hay lịch làm việc thật được nhập trước.

## Mã nguồn và vận hành

- [Giao diện React](src/App.tsx) và [API](backend/worker.js) dùng chung [giá và quy tắc](src/booking.ts). Máy chủ tính giá và kiểm tra thời gian, giới hạn ba yêu cầu chờ duyệt còn hiệu lực mỗi tài khoản, chống gửi trùng và từ chối các lịch chồng nhau của cùng khách.
- [Xác thực](backend/auth.js) dùng TOTP 30 giây, chặn dùng lại và giới hạn số lần thử. Mỗi lần đăng nhập thay thế phiên cũ. Phiên có hạn 12 giờ, phía trình duyệt dùng sessionStorage. Chỉ danh sách yêu thích dùng localStorage. Khi đọc danh sách, máy chủ dọn đơn đã kết thúc hơn 30 ngày. Không gửi dữ liệu khách vào Git.
- GitHub Actions kiểm thử, đóng gói API và xuất bản riêng giao diện từ `dist/` khi đẩy lên `main`. Máy chủ triển khai riêng trên Sites. Chạy `npm run build:api` tạo Worker ESM trong `.tmp/familybox-api/worker/index.js`. Khi phát hành, dùng thư mục `drizzle/` từ [backend](backend/drizzle), binding D1 `DB`, và cấu hình bí mật `AUTH_KEY` (32 byte ngẫu nhiên dạng hex), `OWNER_EMAIL` trên Sites. Giữ nguyên khóa khi nâng cấp vì thay đổi khóa sẽ vô hiệu hóa toàn bộ OTP. Dùng xác thực ChatGPT của Sites cho quyền chủ sở hữu. Không đưa bí mật vào biến Vite. Chỉ thêm migration mới cho cơ sở dữ liệu đang chạy. Đóng gói `dist/server/index.js`, `dist/drizzle/` và manifest Sites của dự án rồi phát hành bằng Sites.
- Máy chủ sản xuất cho phép giao diện từ origin GitHub Pages của chủ dự án. Giữ origin này dành cho mã đáng tin cậy. Không đặt `LOCAL_ORIGIN` khi triển khai. [Kiểm tra API](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/health).

## Chạy cục bộ bằng Node.js 24

Sau `npm ci`, chạy hai lệnh sau ở hai cửa sổ riêng. API thử nghiệm dùng SQLite trong bộ nhớ, mất dữ liệu khi dừng. Máy chủ thử nghiệm không cấp quyền điều phối.

```sh
npm run dev:api
npm run dev
```

Mở [trang thử](http://127.0.0.1:5188/). Khi hai máy chủ đang chạy, dùng Chrome và chạy các lệnh kiểm tra ở cửa sổ thứ ba.

```sh
npm test
npm run build:api
npm run build
npm run test:e2e
```

Kiểm tra giao diện công khai mà không gửi đơn bằng `LIVE_CHECK=1 BASE_URL=https://brendontran667-cmyk.github.io/family-box/ npm run test:e2e`.

[Tài liệu giao diện giai đoạn 1](docs/giao-dien.md) · [Ảnh và nguồn tạo ảnh](docs/hinh-anh.md)
