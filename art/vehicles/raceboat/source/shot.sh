# shot.sh "side" "top,34" ... runs groups two at a time
for g in "$@"; do /tmp/bv/bin/python build.py --render /tmp/${P:-h} --views $g ${X:+--set $X} --samples ${S:-12} --size ${Z:-1254x706} > /tmp/${P:-h}_$g.log 2>&1 & [ $(jobs -r | wc -l) -ge 3 ] && wait -n; done; wait; grep -h "Error\|line " /tmp/${P:-h}_*.log | grep -v Deprec | head
