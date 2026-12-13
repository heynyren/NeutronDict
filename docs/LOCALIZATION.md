# Ngôn ngữ và dữ liệu ngoại tuyến của RaKuLanG 4.51

## Chọn ngôn ngữ

Khi mở APK lần đầu, chọn tiếng mẹ đẻ rồi chọn tiếng đang học. Người đã dùng app có thể vào **Cài đặt** để đổi cả hai. Các lựa chọn nằm trên từng thiết bị. Người học tiếng Nhật có thể chọn tiếng Việt, Anh, Trung giản thể hoặc Hàn để xem giao diện, nghĩa từ và hướng dẫn. Có thể đổi giao diện riêng sang tiếng Nhật. Trên extension, chọn ngôn ngữ giao diện ở phần cài đặt của sổ tay. Các từ điển chuyên ngành và một số chế độ tra trên extension vẫn dùng cặp ngôn ngữ có tiếng Việt.

Các gói dịch JLPT N5–N2 và Kaiwa nằm trong ứng dụng. Đề luyện giữ chữ, cách đọc và câu ví dụ tiếng Nhật cần học. Với giao diện ngoài tiếng Việt, bài hỏi âm Hán Việt chuyển sang hỏi nghĩa chữ Hán. Mã chặng và mã mục học được giữ nguyên. Phần dịch bổ sung được tạo trước với Google Translate và có hiệu chỉnh thủ công. Nội dung do người học nhập, nghĩa đã lưu, nguồn báo và phụ đề gốc giữ nguyên. Phần dịch máy có thể sai ngữ cảnh. Có thể gửi kèm tên cấp, mã chặng và ảnh màn hình để báo lỗi.

Các nghĩa chữ Hán trong bảng `kanji` được chọn lọc và dịch từ KANJIDIC của Electronic Dictionary Research and Development Group (EDRDG) qua [kanji-data](https://github.com/davidluzgouveia/kanji-data), trường meanings. Bản phái sinh của các nghĩa này được chia sẻ theo [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Xem [điều khoản của EDRDG](https://www.edrdg.org/edrdg/licence.html) và `jlpt/dictionary-license.txt` trong mỗi bản cài.

## Khi mất mạng

| Dữ liệu | APK | Chrome và Edge |
| --- | --- | --- |
| Sổ tay, nhóm từ, lịch ôn, ngữ pháp, tiến độ từng ngôn ngữ, chặng JLPT, đoạn luyện nói, phần sửa phụ đề | Capacitor Preferences trong bộ nhớ riêng của app | chrome.storage.local theo hồ sơ và ID extension |
| Cờ chờ đồng bộ và thời điểm thử lại | syncQueue trong Preferences | syncQueue trong chrome.storage.local và lịch chrome.alarms |
| Ảnh đính kèm và ghi âm | Trên thiết bị | Trên máy tính |
| Gói học và bản dịch JLPT | Tệp có sẵn trong APK | Tệp có sẵn trong extension |

Học từ đã lưu và luyện JLPT vẫn hoạt động khi mất mạng. Bài báo đã lưu để đọc ngoại tuyến có thể mở từ Đã lưu. Bài mới, YouTube trực tuyến, AI đám mây và nhiều yêu cầu tra từ mới cần mạng. Không gỡ app, xoá dữ liệu, đổi hồ sơ Chrome hoặc xoá extension khi còn dữ liệu chưa chuyển đi. Bản Preview, Companion và APK thường có vùng lưu khác nhau.

Sau khi sửa, ứng dụng hẹn đồng bộ sau khoảng 2,5 giây. Cờ chờ chỉ lưu trạng thái và thời gian, thường dưới 100 byte JSON. Dữ liệu gốc ở kho cục bộ. Mỗi lần đồng bộ vẫn tải và gửi lại cả gói JSON dùng chung. Ví dụ với kho 2 MB, một vòng đọc và ghi chuyển khoảng 4 MB trước nén. Ảnh, bản ghi âm, lựa chọn giao diện, khóa API và video không nằm trong gói học.

### Ước tính dung lượng

Số liệu dưới đây dùng thẻ tạo từ bộ JLPT, ví dụ nếu có và lịch sử ôn mô phỏng cho một kỹ năng. Đây là kích thước JSON UTF-8, chưa gồm ảnh, ghi âm và chi phí lưu trữ của hệ điều hành. Mỗi MB tương đương một triệu byte.

| Số thẻ | Chưa ôn | Ôn 1 lần mỗi thẻ | Ôn 5 lần mỗi thẻ |
| ---: | ---: | ---: | ---: |
| 100 | 0,04 MB | 0,10 MB | 0,23 MB |
| 1.000 | 0,50 MB | 1,07 MB | 2,39 MB |
| 4.704 | 3,14 MB | 5,81 MB | 11,96 MB |

Từ 8 MB, Apps Script mới nén dữ liệu bằng gzip và mã hoá Base64 trong tệp Drive. Mẫu 11,96 MB còn khoảng 1,90 MB khi nén và mã hóa. Máy chủ kiểm tra SHA-256 và giải nén thử trước khi ghi. Nếu kết quả từ 9,9 MB trở lên hoặc kiểm tra lỗi, máy chủ từ chối ghi để giữ tệp cũ. Dữ liệu trên máy tiếp tục chờ đồng bộ. Nén chỉ giảm dung lượng tệp trên Drive. Nên sao lưu bằng chức năng xuất JSON của app. Tệp Drive có trường rakulangGzipV1 cần đọc qua Apps Script mới.

### Kết nối lại

Khi mạng trở lại, APK đang mở sẽ thử lại. Nếu đã đóng, mở lại để đồng bộ. Extension dùng lịch đánh thức trình nền khi trình duyệt hoạt động, đồng thời kiểm tra lúc khởi động và khi sổ tay có mạng lại. Lỗi liên tiếp sẽ giãn thời gian thử từ 30 giây đến 15 phút. Nếu chưa cấu hình hoặc bị sai URL hay mã bí mật, kiểm tra phần **Đồng bộ Google Drive**. Có thể bấm **Đồng bộ ngay** trên máy thứ hai để lấy thay đổi mới nhất từ máy thứ nhất.

## Tránh ghi đè khi hai thiết bị cùng kết nối lại

1. Sao lưu sổ tay trên từng máy. Dùng cùng một URL và mã trên các thiết bị của cùng một người. Mỗi đồng nghiệp cần kho riêng để tránh trộn dữ liệu.
2. Trong dự án Apps Script đang dùng, giữ nguyên TOKEN và FILE_NAME của bạn, cập nhật mã từ [sync-google-apps-script.gs](../extension/sync-google-apps-script.gs). Chọn **Deploy → Manage deployments → Edit → New version → Deploy** để giữ URL. Không đưa mã bí mật vào GitHub.
3. Cập nhật cả app và extension. Đợi đồng bộ máy thứ nhất thành công, rồi đồng bộ máy thứ hai. Kiểm tra các chặng JLPT và một vài từ đã lưu trước khi thay đổi bản cài cũ.

Máy chủ mới kiểm tra SHA-256 của bản đã đọc trong lúc giữ khóa ghi. Nếu phiên bản thay đổi, máy khách đọc lại và gộp lại, tối đa ba lần trong một lượt. Nếu tiếp tục lỗi, cờ chờ được giữ. Máy chủ cũ hoặc máy khách cũ không có đầy đủ cơ chế kiểm tra này. Từng mục dùng mốc sửa gần nhất, kể cả dấu xoá. Lịch ôn được so riêng theo mốc chấm. Hai bản sửa cùng một trường không có lịch sử riêng để khôi phục. Nên bật giờ tự động trên cả hai máy.

Kiểm thử có thể chạy bằng Node với các tệp trong `kiem-tra` gồm `offline-sync.mjs`, `jlpt-dong-bo.mjs` và `jlpt-languages.mjs`. Bài `language-profile.mjs` chạy Chromium qua Playwright với máy chủ giả lập. Không cần truy cập Drive cá nhân để chạy kiểm thử.
