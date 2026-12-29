# Mục tiêu kỳ thi JLPT N2

Trong **Ôn thi JLPT → N2 → Mục tiêu N2**, chọn ngày thi và các ngày học trong tuần. Có thể dành bảy ngày cuối để ôn lại. Chỉ tiêu lấy số chặng còn lại chia cho số ngày học còn lại, làm tròn lên. Ôn lại chặng cũ vẫn được tính là đã học trong ngày. Dự báo ngày hoàn thành dùng số chặng mới của bảy ngày gần nhất khi đã có đủ lịch sử.

## Bật email cho tài khoản đồng bộ cá nhân

1. Mở [Apps Script](https://script.google.com/home) bằng tài khoản sở hữu kho đồng bộ tiếng Nhật. Mở dự án đang dùng, sao lưu mã hiện tại rồi cập nhật bằng `extension/sync-google-apps-script.gs`. Giữ đúng giá trị TOKEN và FILE_NAME đang dùng.
2. Trong trình chỉnh sửa, chọn hàm `installN2Reminder`, nhấn **Run**, kiểm tra tài khoản và cấp quyền gửi email cho chính dự án. Nếu đã dùng bản cũ, chạy lại hàm để thay lịch cũ. Hàm kiểm tra quyền gửi trước khi thay lịch và chỉ giữ một bộ hẹn giờ.
3. Vào **Deploy → Manage deployments**. Sửa web app hiện có, chọn **New version → Deploy** để giữ địa chỉ kết thúc bằng `/exec`.
4. Trong cài đặt đồng bộ của extension và Android, nhập cùng URL và mã kết nối cho kho tiếng Nhật hoặc kho chung. Trong **Mục tiêu N2**, bật nhắc email và lưu. Sau khi đồng bộ, mở lại mục tiêu để xem trạng thái.
5. Máy chủ kiểm tra mỗi phút theo múi giờ trong mục tiêu. Nếu ngày dự kiến hoàn thành **muộn hơn ngày thi**, hệ thống chỉ gửi **một email lúc 10:00 mỗi ngày**, kể cả ngày nghỉ và ngày đã học. Bộ hẹn giờ có thể chạy muộn vài phút. Không gửi bù sau 10:09 và không gửi thêm lúc 10:00 hoặc vào buổi tối hôm đã cảnh báo. Cảnh báo dừng khi dự báo bằng hoặc sớm hơn ngày thi, khi hoàn thành tất cả chặng hoặc từ ngày thi. Nếu đã trễ rồi nghỉ cả tuần, cảnh báo tiếp tục cho đến khi có kết quả mới hoặc đổi ngày thi. Khi chưa đủ lịch sử để dự báo lần đầu, vẫn dùng lịch nhắc học thông thường.
6. Với lịch nhắc học thông thường, các mốc gửi cách nhau 10 phút từ 22:00 đến 23:50. Nếu Google chạy muộn, hệ thống bỏ qua mốc đã lỡ, tránh gửi dồn. Trên các ngày đã chọn, email có thể đến từ 22:00 đến trước 00:00. Giờ thực tế phụ thuộc bộ hẹn giờ và hạn mức gửi của Google. Khi máy chủ nhận được một chặng N2 đã hoàn thành hôm đó, kể cả ôn lại, email dừng cho hôm đó. Khi học ngoại tuyến, cần kết nối và đồng bộ để máy chủ nhận kết quả.
7. Mỗi email có liên kết học tiếp và nút tắt nhắc trong ngày. Để tắt dài hạn, bỏ chọn nhắc email, lưu rồi đồng bộ.

[Hạn mức dịch vụ Apps Script](https://developers.google.com/apps-script/guides/services/quotas) · [Bộ hẹn giờ của Apps Script](https://developers.google.com/apps-script/guides/triggers/installable)

## Nếu không nhận được thư

Mở **Executions** trong dự án, tìm lần chạy `sendN2Reminder_` lúc 10:00 hoặc vào buổi tối. Nếu thấy `script.send_mail`, chạy lại `installN2Reminder` bằng tài khoản chủ dự án và cấp quyền gửi email. Nếu lần chạy thành công nhưng chưa có thư, kiểm tra ngày học, múi giờ, ngày thi, trạng thái tắt nhắc trong ngày và chặng N2 đã đồng bộ. Hết hạn mức thư cũng sẽ tạm dừng gửi. Không cần xóa dữ liệu hay tạo lại kho đồng bộ.
