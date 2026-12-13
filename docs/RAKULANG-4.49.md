# RaKuLanG 4.49.0

## Cập nhật trên Mac và giữ tiến độ

1. Lưu bài đang làm, xuất sổ tay nếu cần và đóng các tab RaKuLanG. Mở `chrome://extensions` hoặc `edge://extensions` trong **đúng hồ sơ đang học**. Ghi lại ID tiện ích và đường dẫn thư mục đang nạp. Không gỡ tiện ích hoặc xoá dữ liệu.
2. Giải nén gói Mac ở ngoài thư mục cũ. Chạy `Cap-nhat-RaKuLanG.command` và chọn đúng thư mục extension đang dùng. Công cụ giữ mã cũ trong thư mục `RaKuLanG-backup-…/extension` bên cạnh. Chọn thư mục Google Drive **cá nhân** trong Finder nếu muốn chép APK vào đó. Bấm Hủy ở bước chọn Drive để bỏ qua.
3. Trở lại trang tiện ích và bấm **Tải lại** trên RaKuLanG. Kiểm tra ID cũ, phiên bản 4.49.0, sổ tay và các chặng JLPT. Mở lại các tab YouTube. Nếu trình duyệt nạp cùng một thư mục ở hai hồ sơ, hãy tải lại ở cả hai.
4. Nếu macOS chặn tập lệnh, có thể sao chép thư mục mã cũ ra chỗ khác rồi chép nội dung trong `extension/` mới vào đúng thư mục cũ và tải lại. Nếu dùng Git, có thể cập nhật bản sao sạch của nhánh main bằng `git pull --ff-only` rồi tải lại. Không chạy hai cách cùng lúc.

Bản sao mã nguồn không chứa tiến độ. Trình duyệt lưu dữ liệu theo hồ sơ và ID tiện ích. Khi cần quay lại, đóng sổ tay, giữ một bản của thư mục mới, chép bản sao mã cũ về đúng đường dẫn rồi tải lại. Tránh đồng bộ bằng bản cũ sau khi đã gộp kho.

## Chuyển sang một Apps Script

- Đã cấu hình một kho chung hoặc chỉ có một liên kết cũ thì ứng dụng dùng tiếp kho đó. Mỗi ngôn ngữ vẫn có sổ và lịch ôn riêng.
- Nếu có hai kho cũ khác nhau, đồng bộ tự động tạm dừng. Trong cài đặt, nhập URL và mã của kho đích rồi bấm **Gộp dữ liệu từ kho cũ vào kho chung**. Chờ báo thành công, sau đó cấu hình cùng kho đích trên các thiết bị còn lại. Nguồn cũ khác đích chỉ được đọc. Hãy giữ bản sao các tệp Drive cũ cho đến khi kiểm tra xong.
- Với máy có cấu hình riêng cũ, ứng dụng lưu một bản dữ liệu học trước lần ghi chung đầu tiên tại khóa `beforeUnified449` trong bộ nhớ cục bộ. Bản này không chứa tệp ảnh đính kèm. Không gỡ ứng dụng để cài lại nếu Android báo khác chữ ký APK debug.

## Nếu dùng MCP để sửa sổ tay

Hãy cập nhật cả tệp [mcp/neutrondict-mcp.mjs](../mcp/neutrondict-mcp.mjs) trong kho Git và khởi động lại máy chủ MCP trước khi ghi. Tập lệnh Mac chỉ cập nhật extension. MCP cũ có thể ghi thiếu các phần khác của kho chung. Đọc và tra cứu không ghi dữ liệu.

Từ bản này, **Sao lưu .json** trên extension giữ cả tiến độ JLPT. Khi nạp lại, các chặng đã hoàn thành được gộp với tiến độ hiện có. Để hạn chế xung đột khi nhiều thiết bị cùng ghi, chờ đồng bộ xong rồi mới sửa sổ ở máy khác.

## Học và xem video

Nút ngôn ngữ chuyển giữa Anh, Nhật và Trung. Tiếng Trung dùng chữ giản thể, có phiên âm khi dịch vụ trả về. Tranh mới dùng trên các màn chọn cấp, bản đồ và bài học JLPT. N1 vẫn là phần giới thiệu.

Trên máy tính, nếu phụ đề chưa xuất hiện, kiểm tra danh sách CC của video, chọn đúng bản hoặc mở bảng chép lời YouTube. Extension dùng các bản phụ đề mà YouTube cung cấp. Video có giới hạn truy cập hoặc không có phụ đề và bản chép lời có thể vẫn không lấy được.
