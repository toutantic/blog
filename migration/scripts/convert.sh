#!/usr/bin/env bash
# Usage: convert.sh <private-dir> <work-tmp-dir> <site-dir> <wp-root> [--only=slug,...]
# Full conversion pipeline: autop+embeds -> wordpress-export-to-markdown (no image download) -> front-matter mapping + media copy.
set -euo pipefail
P=$1; T=$2; S=$3; WP=$4; ONLY=${5:-}
here=$(cd "$(dirname "$0")" && pwd)
node "$here/autop-wxr.mjs" "$P/export.xml" "$P/export-autop.xml"
rm -rf "$T/conv"; mkdir -p "$T/conv"
nice -n 19 ionice -c3 npx --yes wordpress-export-to-markdown@3 --wizard=false --input "$P/export-autop.xml" --output "$T/conv" \
  --save-images none --post-folders true --frontmatter-fields "title,date" --include-time true --timezone Europe/Paris --quote-date true >/dev/null
nice -n 19 node "$here/build-content.mjs" "$P/export-autop.xml" "$T/conv" "$S/src/content/blog" "$WP" "$P/inventory" $ONLY
