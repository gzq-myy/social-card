#!/usr/bin/env bash
# Build TOS 7 Docker submission packages for KamiCard.
# Each archive contains exactly 4 files at the root:
#   config.ini, kamicard.lang, kamicard.svg, docker-compose.yml
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p release

for arch in x86_64 aarch64; do
  src="tos/package-${arch}"
  out="release/kamicard_${arch}.tar.gz"
  python3 -m json.tool "${src}/config.ini" > /dev/null
  tar -czf "${out}" -C "${src}" config.ini kamicard.lang kamicard.svg docker-compose.yml
  (cd release && sha256sum "kamicard_${arch}.tar.gz" > "kamicard_${arch}.tar.gz.sha256")
  echo "built ${out}"
  tar -tzf "${out}"
done
