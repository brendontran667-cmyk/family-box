# FamilyBox

[Ứng dụng KTV](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/ktv/) dùng phiên Firebase riêng và kiểm tra email đã xác minh với hồ sơ đang hoạt động ở mỗi yêu cầu. Máy chủ Sites kiểm tra danh tính GitHub Actions qua OIDC cho tác vụ nhắc ca trên nhánh main. Khi đổi tên kho hoặc miền Sites cần cập nhật cả tác vụ và cấu hình xác thực trong backend/reminders.js.

[Xem tình trạng tính năng và hướng dẫn cài trên điện thoại](docs/tinh-nang.md)

Web Push dùng biến bí mật `PUSH_VAPID` trên Sites, gồm JSON chứa `publicKey` và `privateKey` P-256 dạng base64url. Giữ nguyên qua các bản phát hành để thiết bị đã đăng ký tiếp tục nhận thông báo. Khóa riêng chỉ nằm trên máy chủ. `pushDevices` trong Firestore lưu đăng ký trình duyệt theo vai trò và tài khoản.

[Đặt lịch](https://brendontran667-cmyk.github.io/family-box/) · [Duyệt đơn dành cho chủ sở hữu](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/admin)

Khách gửi yêu cầu massage tại nhà hoặc tại spa. Mỗi đơn **chờ chủ sở hữu duyệt**. Khách thanh toán trực tiếp sau buổi. FamilyBox không xử lý chuyển khoản hay thanh toán thẻ, email lịch hẹn có thể bật qua Resend.

## Vận hành giai đoạn 4

- Trong **Spa → Phân công ngay**, chọn từng người và lưu. Hệ thống kiểm tra cả khu vực, dịch vụ, ca làm, ngày nghỉ và phòng. Vào **Kỹ thuật viên** để bổ sung vùng tại nhà, ảnh thật, tiểu sử, kinh nghiệm và điểm xuất phát. Khi thiếu tiểu sử, khách thấy danh sách dịch vụ phụ trách.
- Bước đặt lịch ở Buôn Ma Thuột là 30 phút. Các tâm vùng là mốc phục vụ tham khảo. Kiểm tra tâm, bán kính và điểm xuất phát thực của từng người trước khi dựa vào thứ tự khoảng cách.
- Khách xem chính sách ở chân trang và phải tích đồng ý khi đặt. Đơn lưu thời điểm, phiên bản điều khoản và quy tắc hủy. Khi sửa nội dung, đồng bộ phiên bản ở giao diện và API.
- **Lịch hẹn của tôi → Đổi lịch** giữ nguyên giờ cũ đến khi chủ spa chấp thuận. Đơn chờ duyệt vẫn cần được xác nhận riêng. Không giữ chỗ mới trong lúc chờ. Kiểm tra yêu cầu trước giờ cũ và trước hạn đặt của giờ mới.
- Khi ghi thu, chọn bên giữ tiền. **Doanh thu** tính số còn chuyển cho các bên khác bằng tổng thu cả tip trừ phần người thu được hưởng. Hạn đối soát mặc định là 7 ngày sau thu. Xác nhận khi đã chuyển đủ, mỗi phiếu đối soát một lần. Phiếu cũ thiếu người thu được loại khỏi tổng công nợ. CSV có người thu, số còn chuyển, hạn và ngày đối soát.
- **Nhật ký quản trị** hiển thị tối đa 200 thao tác gần nhất trong 30 ngày, gồm cập nhật cấu hình, duyệt, hủy, đổi giờ, ghi thu, đối soát và lỗi gửi thư. Đây là giới hạn hiển thị.
- Đặt biến bí mật `RESEND_API_KEY` và biến `RESEND_FROM` là địa chỉ gửi thuộc miền đã xác minh trong Sites. Không đưa khóa vào GitHub Pages. Sau khi bật, kiểm tra bằng một đơn thử. Khách và chủ spa nhận thư riêng khi tạo, duyệt, từ chối, hủy, đề nghị và xử lý đổi giờ hoặc ghi thu. Không gửi điện thoại, địa chỉ hay ghi chú của khách trong thư. Nếu gửi lỗi, lịch đã lưu vẫn có hiệu lực, cần liên hệ thủ công. Chưa có tác vụ gửi nhắc trước giờ.

## Cấu hình và vận hành

### Đổi giao diện và ảnh

Vào [Quản trị](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/admin) → **Giao diện**. Bạn có thể sửa tên thương hiệu, logo, ảnh bìa, màu chủ đạo, màu nền, kiểu chữ tiêu đề, nội dung đầu trang và dải tiện ích. Chọn bảng màu có sẵn hoặc nhập mã màu. Dùng biểu tượng máy tính và điện thoại để xem minh họa, rồi bấm **Lưu giao diện** để áp dụng. Tên thương hiệu được dùng chung với Cấu hình chung. Địa danh được thêm tự động theo mục Khu vực.

- **Kỹ thuật viên**, **Dịch vụ** hoặc **Spa** → **Chỉnh sửa** → **Chọn ảnh** → **Lưu thay đổi**. Khách thấy ảnh kỹ thuật viên khi người đó có ca phù hợp. Chỉ dùng ảnh được phép công khai.
- Chọn JPG, PNG hoặc WebP tối đa 12 MB mỗi tệp. Trình duyệt thu nhỏ và mã hóa lại trước khi gửi. Dùng logo vuông, ảnh bìa ngang và ảnh chân dung có khuôn mặt ở giữa.
- **Hủy thay đổi** bỏ bản nháp. **Khôi phục giao diện mặc định** cần bấm lưu để có hiệu lực, giữ lại tên thương hiệu và ảnh riêng của dịch vụ, spa, kỹ thuật viên. Giữ bản gốc nếu muốn sử dụng lại ảnh đã thay hoặc gỡ.

### Quản lý kinh doanh

Đăng nhập [trang quản trị](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/admin) bằng email đã xác minh của chủ spa và mật khẩu Firebase. Lần đầu, mở thư đặt mật khẩu hoặc chọn **Quên mật khẩu?** để yêu cầu liên kết mới. Dùng **Cấu hình chung** để sửa thương hiệu, điện thoại, thành phố, giờ bắt đầu và kết thúc, khoảng cách giữa giờ hẹn, số ngày mở lịch, thời gian đặt trước, dự phòng di chuyển, tỷ lệ chia và quy tắc hủy. Có thể tạm ngừng nhận đơn khi cần chỉnh sửa nhiều mục. Bấm **Lưu thay đổi** sau mỗi lần sửa.

1. **Khu vực → Chỉnh sửa → Địa danh hiển thị trên website** đổi tên hiển thị chung trên trang chủ và khi đặt lịch. **Tên khu vực** là tên từng vùng trong danh sách. Hiện chỉ mở Buôn Ma Thuột, Đắk Lắk, với bán kính riêng từng khu vực. Kiểm tra tọa độ tâm và bán kính trước khi lưu. Hệ thống kiểm tra ghim khi đặt và duyệt lịch. Người điều phối cần xác minh địa chỉ nhập bằng chữ trước khi duyệt.
2. **Dịch vụ** quản lý tên, mô tả, ảnh minh họa, thời lượng và đơn giá tại nhà hoặc spa. Giá nhập bằng đồng Việt Nam.
3. **Spa** quản lý tên, địa chỉ, điện thoại, khu vực, số phòng, dịch vụ, giá riêng, tỷ lệ chia, giờ làm và ngày nghỉ. Bỏ trống giá riêng để dùng giá chung. Xóa thời lượng hoặc bỏ dịch vụ khỏi tiệm sẽ gỡ giá riêng tương ứng.
4. **Kỹ thuật viên** quản lý hồ sơ công khai, điện thoại nội bộ, kỹ năng, khu vực, tiệm, tỷ lệ và ca. Cần chọn cả khu vực của tiệm và tiệm tương ứng. Điểm xuất phát dùng để xếp theo khoảng cách đường thẳng đến ghim. Không theo dõi GPS trực tiếp. Sửa tên bằng cách chỉnh hồ sơ hiện tại. Với nhân sự mới, tạo hồ sơ mới.
5. **Lịch làm việc** cho phép xem lịch theo ngày và sửa ca từng người. Ca riêng theo ngày thay thế ca tuần. Ngày nghỉ ưu tiên cao nhất. Việc đổi ca không hủy đơn đã duyệt. Quản trị viên cần kiểm tra lại các lịch đã hẹn khi thay đổi giờ làm.
6. **Điều phối lịch hẹn** hiển thị các yêu cầu và cho phép tìm kiếm, lọc, duyệt, từ chối hoặc hủy. Xác minh điện thoại và thỏa thuận với khách trước khi duyệt hoặc hủy. Màn hình kiểm tra thay đổi sau mỗi 20 giây khi đang xem danh sách. Bấm **Tải lại** để cập nhật ngay.
7. **Doanh thu** tổng hợp theo tháng thu tiền, có bộ lọc kỹ thuật viên và spa, xuất CSV, đối soát từng phiếu. Khi buổi đã kết thúc và thực thu tiền, nhập tip nếu có và xác nhận số tiền tại mục điều phối. Mỗi đơn chỉ ghi thu một lần. Đánh dấu đối soát khi đã thanh toán cho các bên. Nếu khách không sử dụng dịch vụ, chọn **Không thực hiện dịch vụ**.
8. **Đánh giá** hiển thị nhận xét và điểm của khách theo tháng thu, tiệm và kỹ thuật viên. Mỗi tài khoản chỉ được đánh giá một lần cho mỗi đơn của mình đã ghi thu trong 30 ngày sau buổi. Khách khác chỉ xem điểm trung bình và số lượt của kỹ thuật viên khi chọn lịch.

### Xóa dịch vụ, kỹ thuật viên hoặc khu vực

Trong **Dịch vụ**, **Kỹ thuật viên** hoặc **Khu vực**, chọn **Xóa** bên cạnh **Chỉnh sửa**, kiểm tra tên rồi chọn **Xác nhận xóa**. Thao tác xóa hồ sơ và ca làm không thể hoàn tác. Lịch hẹn cũ, phiếu thu và đánh giá được giữ nguyên. Để tạm ngừng, chọn **Chỉnh sửa** và bỏ chọn **Đang hoạt động**.

- Nếu còn đơn chờ duyệt chưa đến giờ hoặc lịch đã xác nhận chưa kết thúc, kiểm tra **Điều phối lịch hẹn** trước khi xóa. Có thể phân công người khác khi duyệt đơn chờ.
- Xóa dịch vụ sẽ gỡ luôn ảnh, giá riêng và phân công liên quan. Cần giữ một dịch vụ đang hoạt động và chọn dịch vụ thay thế nếu kỹ thuật viên hoặc spa chỉ phụ trách dịch vụ này. Mã đã xóa không được cấp lại.
- Để xóa một khu vực, chuyển các spa và kỹ thuật viên liên quan sang khu vực phù hợp. Luôn giữ ít nhất một khu vực đang mở.
- Khi xóa kỹ thuật viên cuối cùng, khách vẫn có thể gửi yêu cầu chờ duyệt. Người điều phối nhập tên người phục vụ khi duyệt. Để dừng nhận lịch, vào **Cấu hình chung** và tắt **Mở nhận yêu cầu đặt lịch**.

### Điều phối và đối soát

Chưa có hồ sơ đối tác thì điều phối nhập tên người phục vụ, địa chỉ spa khi duyệt. Sau khi tạo hồ sơ, hệ thống sử dụng dữ liệu đã cấu hình. Nếu đã có kỹ thuật viên, lịch tại spa yêu cầu hồ sơ tiệm và người được phân công cho tiệm. Nên tạo khu vực, dịch vụ, spa trước khi gán nhân sự. Các mục đã tạm ngừng không còn nhận đơn mới. Bảng giá và thông tin đơn được lưu khi đặt, tỷ lệ chia được ghi khi duyệt. Mặc định kỹ thuật viên nhận 70% và toàn bộ tip, tiệm nhận 0% cho đến khi cấu hình. Phần còn lại là phần của FamilyBox trước chi phí. Đơn đã duyệt từ phiên bản cũ chưa có tỷ lệ riêng dùng tỷ lệ mặc định tại lúc ghi thu.

## Đặt lịch

1. Chọn hình thức, dịch vụ, khu vực, ngày giờ và tiệm nếu có. Khung giờ hiển thị theo giờ Việt Nam. Chọn kỹ thuật viên cụ thể hoặc chọn giờ để hệ thống gợi ý. Ca trống được kiểm tra định kỳ mỗi 20 giây và kiểm tra lại trước khi duyệt.
2. Chọn **Lần đầu? Tạo tài khoản**. Điền email và mật khẩu ít nhất 8 ký tự. Mở liên kết Firebase gửi, rồi quay lại chọn **Tôi đã xác nhận email**. Kiểm tra thư rác hoặc bấm **Gửi lại email xác nhận** nếu cần.
3. Khi quay lại, dùng email và mật khẩu. Nếu từng dùng Authenticator, đăng nhập bằng email đã xác minh rồi vào **Lịch hẹn của tôi → Liên kết lịch cũ từ Authenticator**. Nhập mã tài khoản 16 ký tự và OTP để chuyển lịch một lần sang email này.
4. Nhập họ tên và số điện thoại liên hệ. Nếu đặt tại nhà, nhập địa chỉ và tùy chọn ghim bản đồ. Định vị chỉ chạy khi bấm nút. Các ô bản đồ khu vực đang xem do [OpenStreetMap](https://www.openstreetmap.org/copyright) cung cấp.
5. Mở **Lịch hẹn của tôi** để tải lại trạng thái, hủy hoặc đặt lại. Đơn chờ duyệt được hủy miễn phí. Với lịch đã xác nhận, phí hủy hiển thị chỉ là dự kiến, hệ thống không trừ tiền.

## Mã nguồn và vận hành

- [Firebase Authentication](https://console.firebase.google.com/project/tn-spa-bmt-667/authentication/users) quản lý tài khoản. Máy chủ kiểm chữ ký Google, dự án, hạn dùng, trạng thái tài khoản và email đã xác minh. Mọi thao tác quản trị còn phải khớp với `OWNER_EMAIL` ở máy chủ. Khách chỉ thao tác trên lịch của họ. Dịch vụ yêu thích của người đã đăng nhập đồng bộ qua Firestore trong `favorites`. Khi chưa đăng nhập, danh sách chỉ nằm trong trình duyệt.
- [Firestore Standard tại Singapore](https://console.firebase.google.com/project/tn-spa-bmt-667/firestore/databases/-default-/data) lưu danh mục trong `system/business`, phiên bản đồng bộ trong `system/guard`, hồ sơ email trong `customers`, mã định danh Authenticator cũ trong `legacy`, đơn trong `bookings`, phiếu thu và đánh giá trong `receipts`, bộ đếm trong `limits` và ảnh nén trong `images` (mỗi phần tối đa 700.000 byte). Danh sách lịch hiển thị tới 30 ngày sau buổi. Bản ghi Firestore được giữ lại. Sửa dữ liệu kinh doanh qua trang quản trị để cập nhật đồng bộ giá, ca làm, ảnh và lịch hẹn.
- Trình duyệt không có quyền truy cập Firestore trực tiếp. [Quy tắc Firestore](firestore.rules) chỉ nhận danh tính nội bộ của Worker. Tài khoản kỹ thuật có đuôi `@tn-spa.invalid` trong Firebase Auth là tài khoản máy chủ, không dùng để đăng nhập trang quản trị. Giữ nguyên tài khoản này và khoá `AUTH_KEY` trên Sites. Không đưa khóa, dữ liệu khách hay tập tin xác thực vào Git. Giá trị `FIREBASE_WEB` là JSON cấu hình Web SDK của Firebase, chỉ các trường cấu hình công khai được gửi tới trình duyệt.
- Mỗi yêu cầu đặt và duyệt đều kiểm tra thông tin dịch vụ, giá và lịch làm. Một giao dịch Firestore ghi đồng thời dữ liệu và phiên bản để phát hiện thay đổi cạnh tranh. Nếu báo xung đột hãy tải lại trước khi thử lại.
- GitHub Actions xây dựng và phát hành trang khách trên GitHub Pages khi cập nhật main. `npm run build:api` đóng gói Worker và trang quản trị vào `.tmp/familybox-api/worker/index.js` để phát hành bằng Sites. Khai báo `FIREBASE_WEB`, `OWNER_EMAIL` và `AUTH_KEY` trong môi trường Sites. Kiểm tra và phát hành quy tắc riêng bằng `npx -y firebase-tools@latest deploy --only firestore:rules --project tn-spa-bmt-667`.
- Bản 8 với `IMPORT_LEGACY=yes` đã sao chép dữ liệu D1 và ảnh R2 vào cơ sở dữ liệu trống trong một lần ghi có điều kiện. Không sao chép phiên đăng nhập. Sau khi đối chiếu từng bản ghi và ảnh, bản chạy hiện tại đã loại bỏ mã nhập dữ liệu và quyền tạo lại hồ sơ cũ. Dữ liệu cũ chỉ để đối chiếu. Không chuyển về máy chủ D1 sau khi nhận đơn mới trên Firebase.
- Máy chủ sản xuất cho phép giao diện từ origin GitHub Pages của chủ dự án. Giữ origin này dành cho mã đáng tin cậy. Không đặt `LOCAL_ORIGIN` khi triển khai. [Kiểm tra API](https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site/health).

## Chạy cục bộ bằng Node.js 24

Sau `npm ci`, chạy hai lệnh sau ở hai cửa sổ riêng. API thử nghiệm dùng SQLite trong bộ nhớ, mất dữ liệu khi dừng. Máy chủ thử nghiệm giữ chế độ OTP cũ để kiểm tra chuyển đổi và không cấp quyền điều phối. Các bài thử Firebase dùng dữ liệu mô phỏng và mã thông báo ký bằng khoá thử riêng.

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
