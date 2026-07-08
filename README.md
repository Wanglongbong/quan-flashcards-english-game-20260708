# Flashcards English

Website local để học flashcards tiếng Anh.

## Link Vercel

```text
https://quan-flashcards-english-game-202606.vercel.app/
```

## Chạy localhost

Mở Terminal trong thư mục này rồi chạy:

```bash
python3 -m http.server 5178 --bind 127.0.0.1
```

Sau đó mở:

```text
http://127.0.0.1:5178/
```

## Cách dùng

1. Bấm `Tải file flashcards`.
2. Chọn file `.csv`, `.txt`, `.md`, `.json` hoặc `.pdf`.
3. Chọn mode `Đoán nghĩa`, `Nghe đọc tiếng Anh` hoặc `Nghe trước`.
4. Flashcard sẽ hiện từ tiếng Anh trước.
5. Click vào flashcard để hiện nghĩa hoặc nghe đọc tiếng Anh.
6. Bấm `Tick đúng` hoặc `Tick sai` để tính điểm.
7. Click vùng dưới màn hình để sang flashcard tiếp theo.

Nút `Bật nhạc` tạo nhạc nền vui chơi bằng trình duyệt, không cần file nhạc ngoài.

Các công cụ thêm:

- `Nghe trước`: máy đọc từ tiếng Anh trước, sau đó bấm `Hiện đáp án` để check.
- `Reset điểm`: đưa điểm và thẻ học về ban đầu.
- `Xáo trộn`: đổi thứ tự flashcards.
- `Nghe lại`: đọc lại từ tiếng Anh hiện tại.
- `Tự chạy 5s`: tự hiện đáp án và tự chuyển thẻ theo nhịp 5 giây.
- `Tất cả thẻ`: quay lại toàn bộ flashcards sau khi luyện thẻ sai.
- `Xem trước bộ thẻ`: kiểm tra nhanh flashcards đã đọc từ file.
- Khi bấm `Tick đúng` hoặc `Tick sai`, website sẽ phát sound đúng/sai riêng.
- Ô nhập đáp án có thể tự check gần đúng với từ tiếng Anh hoặc nghĩa.
- `Thẻ sai cần luyện lại` gom các câu sai để học lại.
- `Cài đặt âm lượng` chỉnh riêng nhạc nền và sound đúng/sai.
- Tiến độ được lưu trong trình duyệt để lần sau mở lại vẫn còn điểm và thẻ đang học.

## Dạng file dễ nhất

Tạo file `.csv` như sau:

```csv
English,Meaning
forty,bốn mươi
eighty,tám mươi
first,thứ nhất
```

Hoặc file `.txt` như sau:

```text
forty - bốn mươi
eighty - tám mươi
first - thứ nhất
```

## Lưu ý khi dùng PDF

Website đọc được PDF có chữ thật. Nếu PDF là ảnh scan hoặc ảnh chụp bài học, trình duyệt sẽ không tự nhận chữ trong ảnh.

Thư viện đọc PDF đã nằm trong thư mục `vendor/`, nên không cần tải thư viện ngoài khi mở localhost.
