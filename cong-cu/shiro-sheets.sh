#!/usr/bin/env bash
# Build from the repository root with Blender 4.3 and ImageMagick 7.
set -euo pipefail
frames=${1:?Provide a working folder for the transparent PNG frames}
for look in n5 n4 n3 n2 kaiwa; do
  blender -b -t 4 --python-exit-code 1 -P cong-cu/shiro-3d.py -- "$frames" "$look"
  for variant in full small; do
    size=224; suffix=""
    if [[ "$variant" == small ]]; then size=112; suffix="-small"; fi
    file="jlpt/shiro-$look$suffix.webp"
    magick montage "$frames/$look"/0{00..63}.png -tile 8x8 -geometry "${size}x${size}+0+0" \
      -background none -quality 90 "extension/$file"
    cp "extension/$file" "android/www/$file"
  done
done
for look in n5 n4 n3 n2 kaiwa; do
  blender -b -t 4 --python-exit-code 1 -P cong-cu/shiro-3d.py -- "$frames" "$look" actions
  file="jlpt/shiro-$look-actions.webp"
  magick montage "$frames/$look-actions"/0{00..63}.png -tile 8x8 -geometry +0+0 \
    -background none -quality 90 "extension/$file"
  cp "extension/$file" "android/www/$file"
done
