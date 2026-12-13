# RaKuLanG 4.51.1

## Thiết lập và học ngoại tuyến

APK mới hỏi tiếng mẹ đẻ và tiếng đang học khi mở lần đầu. Nếu đang dùng bản cũ, mở Cài đặt để đổi lựa chọn. Xem [ngôn ngữ, lưu ngoại tuyến và cách cập nhật Apps Script tại URL cũ](LOCALIZATION.md) trước khi dùng nhiều thiết bị.

<img src="4.50/profile.png" width="280" alt="Chọn tiếng mẹ đẻ"> <img src="4.50/n5-en.png" width="280" alt="Bài luyện Kanji N5 bằng tiếng Anh">

## Trang chủ trên Android

Chạm **⇄** cạnh hướng dịch để chuyển lần lượt giữa Anh, Nhật và Trung. Chọn chiều tra ở ô bên cạnh. Trang **Khám phá** có sáu bài từ vựng minh họa cho mỗi ngôn ngữ. Chạm từ để tra, chạm câu để nghe, chạm đúp vào tranh hoặc chạm dấu trang để lưu kèm câu ví dụ. Mục **Đã lưu** lấy nội dung từ sổ tay của ngôn ngữ đang học. Nhấn lại tab Tra từ để cuộn về đầu.

<img src="4.50/home.png" width="340" alt="Bài học tiếng Trung có pinyin ở trang chủ">

## Đọc báo trên Android

Mở [các bản dựng Android tích hợp](https://github.com/heynyren/NeutronDict/actions/workflows/build-integrated-android.yml?query=branch%3Amain), chọn lần chạy thành công trên main và tải **RaKuLanG-integrated-preview** ở mục Artifacts. Cần đăng nhập GitHub. Giải nén để lấy APK. Nếu đã có bản Preview và Android báo xung đột chữ ký, giữ app đang dùng và chọn **RaKuLanG-companion** nếu máy chưa cài bản này. Các bản có kho dữ liệu cục bộ riêng. Đừng gỡ app cũ khi chưa kiểm tra tiến độ ở bản mới.

Mở **Đọc báo**, chạm tin để đọc, bôi đen một từ để tra hoặc lưu cả câu. Chạm dấu trang để đọc sau ở **Đã lưu**. Chọn **Nguồn tin** để thêm RSS/Atom hoặc đổi tần suất cập nhật. Nguồn có thể gửi ảnh của bài viết. Ảnh được tải khi cuộn đến gần bài đó. Nếu không có ảnh hoặc tải lỗi, ứng dụng dùng tranh minh họa theo chủ đề.

Trong bài, chạm **Dễ đọc** để trình bày lại nội dung thành từng đoạn. Nút **Bản gốc** tải lại trang của báo. Dùng **A−** và **A+** để chỉnh cỡ chữ. Dấu trang ở thanh dưới lưu văn bản để đọc ngoại tuyến. Trang cần đăng nhập, chứa ảnh và nội dung tương tác có thể hiển thị đầy đủ hơn ở bản gốc.

Trong **YouTube**, tiêu đề tab đang mở nằm dưới tên Rakubidio. Chạm vào dòng phụ đề để phát lại, nhấn vào từ để tra khi đã bật chế độ học từ.

Ảnh màn hình dưới đây dùng tiêu đề và nguồn tin giả lập để kiểm thử.

<img src="4.50/news.png" width="340" alt="Giao diện tin nổi bật và bài đọc trên điện thoại">

## Gấu Shiro trong JLPT

<img src="4.50/shiro.webp" width="230" alt="Shiro vẫy tay, chớp mắt và cúi chào">

Shiro đồng hành trong N5, N4, N3, N2 và Kaiwa. Gấu được dựng bằng Blender và kết xuất sẵn thành 64 khung hình. Khi bật giảm chuyển động trên thiết bị, gấu đứng yên. Mã chặng và dữ liệu học giữ nguyên.

## Cập nhật trên Mac

Giải nén gói Mac bên ngoài thư mục hiện tại. Chạy `Cap-nhat-RaKuLanG.command`, chọn đúng thư mục extension đang dùng rồi tải lại tiện ích trong hồ sơ trình duyệt cũ. Giữ nguyên ID tiện ích. APK trong gói Mac là bản tiêu chuẩn. Để dùng Đọc báo, chọn bản Android tích hợp phía trên.

Xem thêm [hướng dẫn sao lưu và dùng chung Apps Script](RAKULANG-4.49.md).

## Trợ lý AI trong từ điển

Trong APK tích hợp, mở **Trợ lý AI** và vào cài đặt trong bảng chat. Dùng khóa cá nhân từ [Google AI Studio](https://aistudio.google.com/apikey) với Gemini Flash-Lite hoặc từ [OpenRouter](https://openrouter.ai/keys) với `openrouter/free`. Kiểm tra giới hạn và giá trong tài khoản nhà cung cấp trước khi sử dụng. Khóa được lưu mã hóa trên máy, dùng chung với bảng AI của YouTube trong cùng bản cài.

Chạm **AI** ở bài từ vựng hoặc biểu tượng lấp lánh trong kết quả tra, bản dịch, sổ tay và thẻ học. Chạm gợi ý trong bảng để gửi yêu cầu giải thích nghĩa, cách đọc, cách dùng và lấy ví dụ. Kiểm tra tên dịch vụ và cuộc trò chuyện đang chọn trước khi gửi. Mở cuộc trò chuyện mới nếu muốn tách lịch sử.

Khi gửi gợi ý, từ điển cung cấp từ, cách đọc, nghĩa và câu ví dụ nếu có. Bảng chat cũng có thể sử dụng lịch sử và bộ nhớ theo cài đặt. Không nhập khóa API vào ghi chú, ô chat hoặc Apps Script. APK tiêu chuẩn giữ cách mở Gemini ngoài ứng dụng.
