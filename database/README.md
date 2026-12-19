# Kho học liệu tiếng Nhật v1

Mở **Tiếng Nhật → JLPT → Kho học liệu** trên Android hoặc trong Sổ tay của extension. Chọn **Đề theo kỳ**, cấp độ và kỹ năng để luyện riêng 文字・語彙, ngữ pháp, đọc hiểu hoặc nghe hiểu. Kho dùng độc lập với bản đồ hành trình, kể cả khi hành trình N1 chưa mở. Bài làm thử chỉ tồn tại trên màn đang xem. App không ghi điểm, thay sổ tay hay gửi bài làm lên Apps Script.

## Dùng lại trong tính năng mới

[Tải SQLite nén](https://raw.githubusercontent.com/heynyren/NeutronDict/main/database/jlpt-v1.sqlite.gz) rồi giải nén bằng `gzip -dk jlpt-v1.sqlite.gz`. Cơ sở dữ liệu gồm nội dung, ảnh, đáp án, chỉ mục âm thanh và các trường bổ sung trong `detail_json`. Âm thanh nằm ở [bản phát hành riêng](https://github.com/heynyren/NeutronDict/releases/tag/jlpt-audio-v1). Không cần đăng nhập Drive khi đọc dữ liệu.

Mở `sqlite3 -readonly jlpt-v1.sqlite`. Ví dụ sau lấy câu hỏi 文字・語彙 của N2, các phương án theo đúng thứ tự và đáp án. Vị trí đầu tiên là **1**.

```sql
SELECT q.id, q.prompt, c.position, c.label, q.answer
FROM units u JOIN questions q ON q.unit_id = u.id
JOIN choices c ON c.question_id = q.id
WHERE u.kind = 'exam' AND u.level = 'N2' AND q.skill = 'moji'
ORDER BY q.id, c.position LIMIT 20;

SELECT a.*, p.ja, p.vi, g.detail_json
FROM answer_key a
JOIN questions q ON q.id = a.id
LEFT JOIN passages p ON p.id = q.passage_id
LEFT JOIN groups_jlpt g ON g.id = q.group_id
WHERE a.skill = 'reading' LIMIT 5;

SELECT q.id, c.track, c.start, c.end
FROM questions q JOIN clips c ON q.clip_id = c.id
WHERE q.unit_id = 'n2-2026-07' AND q.skill = 'listening'
ORDER BY c.start;
```

- Dùng khóa văn bản `units.id`, `questions.id` và `words.id` để lưu tiến độ riêng. Giữ nguyên các khóa cũ khi bổ sung học liệu. Tách `kind='mock'` và `kind='practice'` khi thống kê đề theo kỳ.
- Một bài đọc có thể nằm ở `groups_jlpt.detail_json` trong trường `supplement`. Các ảnh WebP được tra theo tên trong bảng `pictures`. Lời thoại có trong `lines` và phần chi tiết nhóm, câu hoặc bài hội thoại. Một đoạn âm thanh có thể dùng chung cho nhiều câu.
- `word_sources` lưu sách và số thứ tự gốc. Trong `word_quiz`, giá trị JSON kiểu số chỉ mục từ `word-<số>`, kiểu chuỗi là nội dung trực tiếp. Dạng `nghia` dùng nghĩa của từ tham chiếu. Các dạng khác dùng mặt chữ. Phần này có sẵn qua API để phát triển chế độ luyện từ.
- Với tệp ghép, dùng đường dẫn `media` trong `metadata` nối với `track` và `?bank=1#t=<start>,<end>`. Đơn vị là giây. N1 phát cả nhóm câu. N2 và hội thoại có mốc theo đoạn. Để nghe ngoại tuyến, chọn ZIP gốc N1 hoặc N2 cho phiên hiện tại. App đọc vùng byte từ `byte_offset` dài `byte_count` và kiểm tra SHA-256 từng đoạn trước khi phát. Nén lại ZIP sẽ thay đổi vị trí byte.

### Trong app

Hai bản dùng cùng dữ liệu JSON trong `extension/jlpt/bank/` và `android/www/jlpt/bank/`. Nội dung chữ và ảnh có sẵn ngoại tuyến. Danh mục ở `index.json`. Mỗi bài có tệp `<id>.json`. Để tránh đóng gói hai lần, app đọc các tệp này theo nhu cầu. Bản SQLite là bản xuất riêng cho lập trình viên.

```js
const rows = await JlptBank.list({kind:"exam", level:"N2", skill:"moji"});
const paper = await JlptBank.load(rows[0].id);
const items = paper.questions.filter(q => q.skill === "moji");
const words = await JlptBank.findWords("人生", {book:"M2"});
const quiz = await JlptBank.quiz("doc", "word-0"); // doc, nghia, dong, trai
```

Khi cập nhật dữ liệu, sửa bản extension, đồng bộ sang Android rồi chạy từ gốc repo với Python 3.11+ và Node 22. Điều chỉnh các tổng kiểm tra nếu thêm bài. Trình xuất dựng lại từ dữ liệu đã chuẩn hóa trong repo, không cần đọc lại Drive.

```sh
python3 cong-cu/jlpt-bank/sqlite_bank.py database/jlpt-v1.sqlite.gz
node kiem-tra/jlpt-bank.mjs
```

## Phạm vi bản nhập

Nguồn là ba gói học liệu được chia sẻ qua Drive. Các nhãn kỳ thi, cấp độ, đáp án và lời giải theo nguồn, chưa được xác nhận là đề hay đáp án chính thức. Nhãn giao diện hỗ trợ năm ngôn ngữ. Nội dung bài giữ tiếng Nhật và bản dịch tiếng Việt khi có. Kiểm tra quyền đối với từng nguồn trước khi phân phối lại.

| Nhóm | Nội dung |
| --- | --- |
| Đề theo kỳ | 28 bộ N1 từ 12/2010 đến 12/2024 và 32 bộ N2 Super Shiken từ 07/2010 đến 07/2026 |
| Kỹ năng trong 60 bộ | 1.694 câu chữ và từ vựng, 1.243 ngữ pháp, 1.343 đọc, 1.960 nghe |
| Đề dự đoán | 101 câu N2 tháng 12/2026, tách riêng |
| Đọc thêm | 340 bài, gồm 300 bài có tổng cộng 900 câu và 40 bài không kèm câu hỏi |
| Từ vựng | 8.768 mục từ từ Mimikara, Tango, Tettei và đề thi, có thể trùng mặt chữ. Có 17.422 bộ luyện từ riêng |
| Giao tiếp | 48 bài hội thoại, 240 mẫu câu và 100 tình huống luyện nói |
| Tư liệu | 18 mục tham khảo và 127 trang kịch bản N1 nhận dạng bằng OCR |
| Âm thanh | 2.370 đoạn gốc, khoảng 47,7 giờ trong 220 tệp |

Tổng 7.241 câu có đáp án gồm 6.240 câu theo kỳ, 101 câu dự đoán và 900 câu đọc thêm. Tám kỳ N1 chỉ có tên trong danh mục gốc, xem `unavailableN1`. N1 tháng 7/2021 phần nghe 2 thiếu lời thoại, có âm thanh. Bốn câu N2 được tách lại từ bố cục lỗi và đánh dấu `review`. Các trang OCR chưa được hiệu đính, chỉ dùng tham khảo. Đã loại mã chạy, âm thử, tài liệu quản trị, bản nháp và bản xuất lặp nội dung.
