#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -f themes/.ready ]]; then
 tmp=$(mktemp -d)
 trap 'rm -rf "$tmp"' EXIT
 mkdir -p themes/{lotusdocs,bootstrap}
 curl -fsSL --retry 3 https://codeload.github.com/colinwilson/lotusdocs/tar.gz/3d1639d13e4a4dd26e1311e9de90ad541b1048a4 -o "$tmp/lotus"
 echo "11c55ee398d7e2e28e16c886fa7285683a6197e8263078ad0f3b26d1049a98fe  $tmp/lotus" | sha256sum -c -
 tar -xzf "$tmp/lotus" -C themes/lotusdocs --strip-components=1
 rm -f themes/lotusdocs/config.toml
 touch themes/.ready
fi
mkdir -p themes/bootstrap/assets/{js,scss/bootstrap}
cp -R ../node_modules/bootstrap/js themes/bootstrap/assets/js/bootstrap-new
rm -rf themes/bootstrap/assets/js/bootstrap
mv themes/bootstrap/assets/js/bootstrap-new themes/bootstrap/assets/js/bootstrap
cp -R ../node_modules/bootstrap/scss/. themes/bootstrap/assets/scss/bootstrap/
hugo --minify --cleanDestinationDir "$@"
