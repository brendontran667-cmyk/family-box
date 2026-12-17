# Sao lưu thủ công và diễn tập phục hồi TN Spa

Công cụ chỉ xử lý các collection cấp gốc với trường JSON và ảnh nhị phân trong images của ứng dụng trong Firestore tn-spa-bmt-667. Không gồm Firebase Authentication, Storage, chỉ mục, quy tắc, subcollection hay secrets. Không thiết lập lịch tự động. Đọc, ghi, lưu dữ liệu và tạo cơ sở dữ liệu khi chạy thực tế có thể phát sinh phí.

Dùng Node 22 trở lên và npm ci ở thư mục gốc, npm install --prefix functions. Cần Application Default Credentials có quyền đọc nguồn. Tạm dừng ghi và thay đổi cấu trúc trong lúc xuất. Chọn đường dẫn riêng ngoài kho mã, lưu mật khẩu riêng trong trình quản lý mật khẩu. Trên zsh dùng các lệnh sau.

```sh
read -rs 'BACKUP_PASSWORD?Mật khẩu sao lưu dài và ngẫu nhiên: '
export BACKUP_PASSWORD
node scripts/firestore-backup.mjs export "$HOME/tn-spa-20261217.enc"
node scripts/firestore-backup.mjs verify "$HOME/tn-spa-20261217.enc"
unset BACKUP_PASSWORD
```

Để diễn tập ngoại tuyến, đặt FIRESTORE_EMULATOR_HOST=127.0.0.1:18085 ở cả ba bước và dùng dữ liệu mẫu trong dự án demo-tn-recovery của Firestore Emulator. Khóa định danh dự án trong bản sao ngăn dùng lẫn dữ liệu diễn tập với dữ liệu thật. Để phục hồi bản thật, bỏ biến FIRESTORE_EMULATOR_HOST và chuẩn bị trước một database trống có tên recovery-... với quyền ghi giới hạn sau khi duyệt chi phí. Chặn truy cập công khai. Nhập lại mật khẩu như trên rồi chạy lệnh dưới đây. Công cụ chỉ tạo mới và so sánh lại từng tài liệu.

```sh
node scripts/firestore-backup.mjs restore "$HOME/tn-spa-20261217.enc" recovery-test
unset BACKUP_PASSWORD
```

Nếu bị gián đoạn, dùng đích trống mới. Kiểm tra số lượng đơn, điểm, mã, tổng phiếu thu và lịch nhóm. Không nối bản phục hồi với thông báo thật. Chỉ lên kế hoạch chuyển dữ liệu sau khi đối chiếu các thay đổi từ lúc sao lưu và được chủ spa duyệt. Xóa bản diễn tập sau khi xác minh. Chạy npm test để thử quy trình bằng dữ liệu giả, không cần tài khoản đám mây.
