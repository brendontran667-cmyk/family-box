# Đề xuất giao diện đặt massage FamilyBox

Đặt **Tại nhà / Tại spa** ngay đầu trang. Khách chọn dịch vụ, khu vực và thời gian một lần. Khi đổi địa điểm, giữ nguyên những lựa chọn đó để khách thấy rõ giá chênh bao nhiêu, ai có thể nhận và lúc nào bắt đầu.

| Trang chủ | So sánh giá và giờ | Kiểm tra trước khi đặt |
| --- | --- | --- |
| ![Trang chủ](screens/mobile.png) | ![Chọn kỹ thuật viên](screens/results.png) | ![Xác nhận](screens/review.png) |

Ảnh chụp bản chạy trên Chrome ở chiều rộng 390 px. Ảnh đầu là lựa chọn mặc định. Hai ảnh tiếp theo minh họa dịch vụ 90 phút tại Quận 3.

## Đối chiếu giao diện công khai

Quan sát ngày 15/12/2026 trên các trang web công khai. Phần dưới nhận xét thứ tự thông tin và thao tác mà người truy cập có thể thấy. Chưa kiểm thử bên trong ứng dụng đăng nhập hay đo tỷ lệ chuyển đổi của đối thủ.

| Nền tảng | Điểm dễ nhận thấy | Quyết định cho FamilyBox |
| --- | --- | --- |
| [Glow](https://glowvietnam.com/vi/massage-tai-nha) | Danh mục có bộ lọc thành phố, giới tính và danh sách kỹ thuật viên kèm điểm, số đánh giá, nút đặt. Phù hợp khi khách đã biết mình muốn gặp ai. | Cho khách mới chọn nhu cầu trước. Ở kết quả, đặt giờ trống ngay dưới từng người. Giữ lối vào “Kỹ thuật viên” cho khách muốn chọn người trước. |
| [Zena](https://zenavietnam.com/) | Trang chủ diễn giải dịch vụ, giá và hỗ trợ, có liên kết tải ứng dụng. [Mô tả trên Google Play](https://play.google.com/store/apps/details?hl=vi&id=com.zena.massagenow) cũng giới thiệu tìm spa. | Cho khách từ tìm kiếm hoặc liên kết chia sẻ hoàn thành luồng ngay trên web. Đặt chính sách bên cạnh bước xác nhận. |
| [Fresha](https://www.fresha.com/) | Đưa ba trường dịch vụ, địa điểm và thời gian vào vùng tìm kiếm chính. | Dùng cùng nhóm thông tin, thêm giá và thời lượng vào nút tìm. Không cần cung cấp số điện thoại để xem giờ. |
| [Urban](https://urban.co/en-gb) | Đưa thông tin kiểm định chuyên viên, giờ hoạt động và lựa chọn hủy gần nút đặt. Hướng dẫn chọn dịch vụ, thời gian, địa điểm trước khi chọn người. | Đưa thông tin tay nghề vào thẻ kỹ thuật viên. Tính phí hủy bằng tiền tại bước kiểm tra lịch để khách hiểu chi phí sát giờ. |

## Hành trình nên ưu tiên

1. **Trang chủ.** Trên điện thoại, ba trường xếp dọc để nhấn bằng ngón tay. Trên máy tính, chúng nằm trên một hàng. Khách có thể bắt đầu bằng ảnh dịch vụ hoặc dùng nút tìm ngay. Tên dịch vụ và giá hiện bằng chữ, độc lập với ảnh.
2. **So sánh.** Ví dụ, massage toàn thân 90 phút tại nhà có giá đề xuất 640.000đ. Giả sử spa có giá 560.000đ, khách có thể cân nhắc khoản chênh 80.000đ mà vẫn giữ khu vực và giờ. Nếu không đủ thời gian di chuyển, hệ thống gợi ý spa còn chỗ đúng giờ đó. Chỉ chuyển khi khách bấm đồng ý.
3. **Chọn người và giờ.** Hiện kỹ thuật viên đúng kỹ năng và có lịch phù hợp. Khi có dữ liệu thật, bổ sung ảnh đã xác minh, lần sát hạch gần nhất, tỷ lệ đúng giờ và số buổi đã hoàn thành. Tại spa cần thêm ảnh phòng, vị trí và chỉ đường. Tại nhà cần hiển thị giờ đến dự kiến và yêu cầu chuẩn bị.
4. **Kiểm tra.** Hiện dịch vụ, người thực hiện, giờ, nơi, giá cuối cùng và phí hủy. Bản thật chỉ nên hỏi địa chỉ chi tiết ở nhánh tại nhà. Nếu địa chỉ thay đổi chi phí hoặc giờ, cần để khách xác nhận lại trước khi trả tiền.
5. **Quay lại.** Lưu yêu thích, xem lịch, hủy hoặc đặt lại dịch vụ. Khi kết nối lịch thật, nên ưu tiên người đã phục vụ nếu còn giờ phù hợp và có lựa chọn thay thế.

## Giả định dùng để dựng bản mẫu

- Giá tại nhà lấy từ bảng đề xuất của dự án. Massage đá nóng được tính bằng giá massage toàn thân cộng 80.000đ. Giá spa được đặt giả định để thử so sánh. Các mức này chưa phải báo giá bán chính thức.
- Dùng Quận 1, Quận 3 và Bình Thạnh làm nhãn khu vực dễ nhận biết. Ba spa và sáu kỹ thuật viên minh họa không đại diện cho đối tác đã ký kết.
- Bản thử dự trù 60 phút trước giờ tại nhà, 15 phút tại spa. Giữa các buổi của cùng một người, dự trù 45 phút khi cần di chuyển và 15 phút tại spa. Cần thay bằng thời gian di chuyển thực tế và lịch từng cơ sở.
- Phí hủy thử nghiệm là 0% nếu còn hơn 2 giờ, 20% khi còn từ 30 phút đến 2 giờ và 50% khi còn dưới 30 phút. Chưa xét trường hợp kỹ thuật viên đã xuất phát, khách vắng mặt hay phụ phí ngoài vùng.

## Cách kiểm tra tính dễ dùng

Đây là phương án đề xuất dựa trên quan sát giao diện. Thử trước với 5–8 khách lần đầu và khách thường đặt. Không gợi ý phím cần bấm khi họ làm ba việc sau.

| Nhiệm vụ | Dấu hiệu hoàn thành | Điểm cần ghi nhận |
| --- | --- | --- |
| Tìm 90 phút massage toàn thân ở Quận 3 chiều mai, so sánh tại nhà với spa | Đọc đúng giá hai bên và giữ được ngày, giờ | Thời gian đến khi thấy giá, số lần nhập lại |
| Đặt lúc 08:00 khi kỹ thuật viên không kịp đến nhà nhưng spa còn chỗ | Chọn được lịch cùng giờ hoặc chủ động chọn giờ khác | Có hiểu mình sẽ đến spa không, bao nhiêu người bỏ cuộc |
| Xem phí hủy một lịch gần giờ và đặt lại | Nêu được số tiền trước lúc bấm hủy và tìm được đơn sau khi tải lại | Số lần cần trợ giúp, bấm nhầm hoặc hiểu sai giá |

Đề xuất đo tỷ lệ tìm được giờ, tỷ lệ chọn giờ rồi xác nhận, thời gian đến khi hoàn tất và tỷ lệ đổi kênh thành công khi hết chỗ. Nếu khách thường bỏ dở ở bước chọn kỹ thuật viên, thử so sánh với phiên bản có thêm nút “Chọn người có lịch sớm nhất”.
