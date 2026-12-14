# FamilyBox

[Mở bản thử nghiệm trên GitHub Pages](https://brendontran667-cmyk.github.io/family-box/)

Website tiếng Việt để thử đặt massage tại nhà hoặc tại spa. Khách chọn dịch vụ, so sánh giá và lịch theo địa điểm, chọn kỹ thuật viên rồi xác nhận. Có thể lưu dịch vụ yêu thích, hủy và đặt lại.

**Bản mẫu giao diện.** Lịch hẹn chỉ lưu trong trình duyệt. Website chưa tiếp nhận đơn thật, chưa có máy chủ đặt lịch và không xử lý thanh toán. Tên, kinh nghiệm, trạng thái kiểm định và lịch của các đối tác đều là dữ liệu minh họa.

[Đề xuất giao diện và đối chiếu bốn nền tảng](docs/giao-dien.md) · [Ảnh và nguồn tạo ảnh](docs/hinh-anh.md)

![Trang chủ FamilyBox trên máy tính](docs/screens/desktop.png)

## Chạy trên máy

Dùng Node.js 24 và npm. Mở thư mục dự án và chạy lần lượt

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Mở [FamilyBox trên máy](http://127.0.0.1:5173/). Thử chọn massage toàn thân 90 phút, Quận 3. Tìm lịch, chuyển giữa hai địa điểm, chọn giờ rồi xác nhận đặt thử. Làm mới trang và vào “Lịch hẹn của tôi” để kiểm tra lịch đã lưu.

## Kiểm thử

```sh
npm test
npm run build
npm run test:e2e
```

Hai lệnh đầu kiểm tra quy tắc bằng Node.js và biên dịch TypeScript với Vite. Lệnh cuối dùng Playwright với Google Chrome, cần giữ máy chủ ở cổng 5173 trong cửa sổ khác. Có thể đặt `BASE_URL` hoặc `CHROME_CHANNEL` để đổi môi trường. Đặt `SNAPSHOTS=1` để lưu ảnh kiểm tra trong `.tmp/`.

## GitHub Pages

[Quy trình triển khai](.github/workflows/pages.yml) chạy kiểm thử và dựng trang khi có thay đổi trên nhánh `main`. Chỉ thư mục `dist` được xuất bản. Trong Settings → Pages, nguồn triển khai là GitHub Actions.

Để kiểm tra bản dựng ở đúng đường dẫn dự án, chạy `npm run build` rồi `npm run preview -- --base /family-box/ --port 4173 --strictPort`. Trong cửa sổ khác, chạy `BASE_URL=http://127.0.0.1:4173/family-box/ npm run test:e2e`.

## Phạm vi

- [Dữ liệu và quy tắc](src/booking.ts) gồm 4 dịch vụ, 3 khu vực TP.HCM, 6 kỹ thuật viên và 1 phòng mẫu tại mỗi spa. Lịch mở trong 7 ngày theo giờ Việt Nam. Mốc nhận lịch sớm nhất, ca làm và thời gian đệm đều dùng để thử nghiệm.
- [Trang chủ](src/App.tsx) lưu danh sách yêu thích và lịch thử trong localStorage. Xóa dữ liệu trang sẽ xóa cả hai. Các thiết bị độc lập với nhau.
- [Bộ lọc](src/Controls.tsx) và [kết quả đặt lịch](src/Schedule.tsx) dùng chung thông tin lựa chọn cho hai hình thức phục vụ. Quy tắc hủy trong bản thử chỉ xét thời gian còn lại.
- Ảnh, phông chữ và biểu tượng được phục vụ từ chính trang. Không cần khóa API để chạy thử.

## Trước khi nhận khách thật

Ưu tiên xây API và cơ sở dữ liệu dùng chung để khóa lịch kỹ thuật viên, phòng và thời gian di chuyển trong cùng một giao dịch. Sau đó tích hợp xác minh khách, hồ sơ đối tác được kiểm tra, địa chỉ phục vụ, phí theo khu vực, thanh toán, hoàn tiền và kênh xử lý sự cố. Cần đối soát giá và chính sách với từng đối tác trước khi mở đặt thật.
