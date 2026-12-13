#!/bin/bash
# Chỉ dùng với gói Mac giải nén từ bản phát hành RaKuLanG.
set -euo pipefail
base=$(cd "$(dirname "$0")" && pwd -P)
src="$base/extension"
stop() { printf '%s\n' "$1" >&2; exit 1; }
check_extension() {
  [ -f "$1/manifest.json" ] && [ -f "$1/notebook.js" ] && [ -f "$1/background.js" ] &&
    grep -Eiq '"name"[[:space:]]*:[[:space:]]*"(RaKuLanG|NeutronDict)' "$1/manifest.json"
}
check_extension "$src" || stop 'Hãy giải nén trọn gói Mac trước.'
[ -f "$src/jlpt/hanh-trinh.webp" ] || stop 'Thiếu tranh JLPT.'
selected=$(osascript -e 'POSIX path of (choose folder with prompt "Chọn đúng thư mục extension RaKuLanG đang nạp trong Chrome hoặc Edge. Nếu chưa chắc đường dẫn, hãy bấm Hủy.")')
selected=${selected%/}
if [ ! -f "$selected/manifest.json" ] && [ -f "$selected/extension/manifest.json" ]; then
  selected="$selected/extension"
fi
[ ! -L "$selected" ] || stop 'Hãy chọn thư mục gốc, không chọn liên kết.'
dest=$(cd "$selected" && pwd -P)
check_extension "$dest" || stop 'Thư mục này không phải extension RaKuLanG.'
case "$base/" in "$dest/"*) stop 'Hãy giải nén bên ngoài thư mục cũ.';; esac
case "$dest/" in "$base/"*|*/Library/Application\ Support/*/Extensions/*) stop 'Chọn thư mục mã nguồn cũ đang nạp thủ công.';; esac
[ ! -e "$dest/.git" ] || stop 'Thư mục này là kho Git. Hãy cập nhật bằng Git để giữ lịch sử.'
parent=$(dirname "$dest")
if [ -e "$parent/.git" ]; then
  changes=$(git -C "$parent" status --porcelain -- "$(basename "$dest")")
  [ -z "$changes" ] || stop 'Có thay đổi chưa lưu trên Git. Đã dừng để bảo vệ công việc của bạn.'
fi
osascript -e 'on run argv' -e 'display dialog ("Đã lưu bài đang làm và đóng tab sổ tay? Cập nhật tại " & (item 1 of argv) & " và giữ bản cũ bên cạnh. Không gỡ extension.") buttons {"Hủy", "Cập nhật"} default button "Cập nhật" cancel button "Hủy"' -e 'end run' "$dest" >/dev/null
backup=$(mktemp -d "$parent/RaKuLanG-backup-XXXXXXXX")
ditto "$src" "$backup/new"
diff -qr "$src" "$backup/new" >/dev/null || stop 'Bản chép chưa đủ. Thư mục đang dùng vẫn nguyên vẹn.'
restore_if_needed() {
  if [ ! -e "$dest" ] && [ -d "$backup/extension" ]; then mv "$backup/extension" "$dest"; fi
}
trap restore_if_needed EXIT
mv "$dest" "$backup/extension"
mv "$backup/new" "$dest"
trap - EXIT
printf 'Đã cập nhật tại %s\nMã nguồn cũ ở %s/extension\n' "$dest" "$backup"
printf 'Trong hồ sơ đang học, vào chrome://extensions hoặc edge://extensions rồi bấm Tải lại trên RaKuLanG. Không gỡ tiện ích.\n'
set -- "$base"/RaKuLanG-*.apk
if [ "$#" -eq 1 ] && [ -f "$1" ]; then
  apk="$1"
  folder=$(osascript -e 'POSIX path of (choose folder with prompt "Chọn thư mục Drive cá nhân để chép APK. Bấm Hủy để bỏ qua.")') || exit 0
  file="${folder%/}/$(basename "$apk")"
  [ ! -e "$file" ] && [ ! -L "$file" ] || stop 'Đã có tệp cùng tên. Giữ nguyên tệp cũ.'
  cp -n "$apk" "$file"
  cmp "$apk" "$file"
  printf 'Đã chép APK vào %s\n' "$file"
fi
