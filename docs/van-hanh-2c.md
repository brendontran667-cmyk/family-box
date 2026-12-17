# TN Spa & Beauty · Hướng dẫn vận hành 2C

## Chủ nền tảng

Vào [Cấu hình chung](https://tn-spa-bmt-667.web.app/admin?view=settings) → **Gói tháng, thẻ quà tặng và tự giao ca**. Chỉ chủ nền tảng quản lý gói và ghi thu.

1. **Tạo gói và quy định sử dụng**. Chọn gói tháng, gói liệu trình hoặc thẻ. Đặt giá bán. Với gói, chọn một dịch vụ, thời lượng, số lượt và số tiền tối đa bù cho mỗi lượt. Với thẻ, nhập mệnh giá. Gói tháng có hiệu lực một tháng kể từ khi kích hoạt theo giờ Việt Nam, chốt ngày cuối tháng nếu cần, không tự gia hạn. Gói lượt và thẻ cho nhập hạn theo ngày, 0 là không hết hạn. Muốn đổi chính sách, ngừng bán và tạo gói mới. Quyền lợi đã cấp giữ nguyên.
2. **Cấp gói**. Khách mở Tài khoản → Thành viên → Tạo mã thành viên. Đối chiếu mã của người nhận, kể cả khi người khác mua tặng. Chỉ xác nhận sau khi đã nhận đủ tiền. Mỗi giao dịch cần mã chứng từ duy nhất 6–48 ký tự chữ số, chữ cái Latin, dấu gạch ngang hoặc gạch dưới.
3. **Sử dụng**. Trong lịch đã xác nhận, khách mở Điều chỉnh dịch vụ và dùng gói. Một gói hoặc thẻ được giữ cho một ca tại một thời điểm. Bỏ lựa chọn trước khi đổi giờ. Hủy lịch sẽ giải phóng số dư. Gói dùng cho một khách và một dịch vụ. Thẻ trừ dần. Khi kết thúc, chủ nền tảng kiểm tra tiền còn thiếu và tip, xác nhận thu để trừ lượt hoặc số dư. Nếu đã trả trước đủ, vẫn xác nhận phần còn lại bằng 0 để hoàn tất ca.
4. **Đối soát**. Sổ trả trước tách tiền bán gói và hoàn tiền. Không cộng tổng giá bán gói vào doanh thu dịch vụ một lần nữa. Hoa hồng tính trên giá dịch vụ sau ưu đãi. Chủ nền tảng chịu chênh lệch giữa giá trị gói đã dùng và giá bán phân bổ. Ví dụ thẻ 1.000.000đ bán 800.000đ, dùng 500.000đ sẽ phân bổ 400.000đ. Khi hoàn, bỏ giữ gói trước, kiểm tra số tiền đã hoàn thực tế rồi đóng toàn bộ phần chưa dùng. Thao tác chỉ ghi sổ, không tự chuyển khoản.
5. **Phân công và xét bậc**. Mặc định duyệt tay. Nếu bật tự giao, hệ thống chỉ xét lịch đơn lẻ, KTV có tài khoản và đáp ứng ca, dịch vụ, phòng, vùng. Ca tại nhà cần ghim. Ưu tiên KTV khách chọn. Đơn nhóm, lịch lặp và đơn không đủ điều kiện chờ duyệt. Điểm gợi ý gồm khoảng cách 30, đánh giá 25, dịch vụ 20, hoàn thành 15 và tải công việc 10. Khi thiếu khoảng cách hoặc đánh giá, dùng 15 điểm cho mỗi tiêu chí thiếu.
6. **Nâng bậc**. Xét 90 ngày gần nhất. Bậc 2 cần 15 ca đã thu, ít nhất 5 đánh giá, 4,5 sao và 90% hoàn thành. Bậc 3 cần 50 ca, 10 đánh giá, 4,8 sao và 95%. Chủ nền tảng duyệt, hoa hồng giữ nguyên.

## Khách hàng

- Dùng Google tại trang khách. Tài khoản email đã có thể mở Thành viên → Liên kết Google. Kiểm tra đúng tài khoản trước khi liên kết.
- Các mốc Bạc, Vàng, Kim cương và VIP là 2, 5, 10 và 20 triệu đồng dịch vụ đã thanh toán, không tính tip. Không tự giảm giá. Để giới thiệu, gửi đường dẫn trong Thành viên. Người nhận tạo mã riêng rồi xác nhận mã người giới thiệu trước lần thanh toán dịch vụ đầu tiên. Chỉ ghi nhận một lần, chưa trả thưởng.
- Ở bước xác nhận, ghép tối đa 5 dịch vụ cho một người, cùng KTV và địa điểm. Có thể thêm trước ca nếu còn đủ giờ và phòng, chưa di chuyển và chưa giữ gói. Hủy cả buổi. Lịch lặp 2–8 tuần chỉ có một dịch vụ mỗi buổi, không dùng điểm hoặc mã giảm. Một ngày bị trùng sẽ chặn cả lần gửi. Duyệt và hủy từng buổi.
- Nếu mất mạng khi đã mở trang đặt, bấm **Lưu lịch nháp trên máy**. Mở Tài khoản khi có mạng, kiểm tra lại giá, chọn giờ và xác nhận. Nháp chưa giữ chỗ. Không lưu tên, điện thoại, địa chỉ hoặc GPS trong nháp.

## Diễn tập phục hồi

Đặt biến môi trường BACKUP_PASSWORD an toàn và kiểm tra tệp bằng `node scripts/firestore-backup.mjs verify <tệp>`. Dùng Firestore Emulator riêng trên 127.0.0.1, đặt FIRESTORE_EMULATOR_HOST tới cổng của trình giả lập rồi chạy `node scripts/firestore-backup.mjs rehearse <tệp>`. Lệnh chỉ nhận bản mã hóa đúng dự án, tạo đích recovery-* mới trên trình giả lập và so sánh từng tài liệu. Không ghi vào dữ liệu đang phục vụ. Dừng trình giả lập và xóa dữ liệu tạm sau khi kiểm tra. Không đưa tệp sao lưu, mật khẩu hoặc dữ liệu khách vào Sheet.
