#!/usr/bin/env bash
# Usage: dns-inventory.sh <domain> <out-file>   Read-only DNS lookups (public records) to prepare a zone move.
# A zone cannot be listed over DNS: this queries the apex types and a list of common names. The authoritative source is the registrar's zone export.
set -uo pipefail
D=$1; OUT=$2; : > "$OUT"
q() { local name=$1 type=$2; local r; r=$(dig +short +time=3 +tries=2 "$type" "$name" 2>&1); [ -n "$r" ] && printf '%s\t%s\t%s\n' "$name" "$type" "$(echo "$r" | tr '\n' ' ')" >> "$OUT"; }
for t in NS SOA A AAAA MX TXT CAA DS DNSKEY; do q "$D" $t; done
NS1=$(dig +short NS "$D" | head -1)
for h in www blog blogpro blogcomments blogcomments-staging staging shop boutique mail webmail smtp imap pop pop3 ftp sftp ns ns1 ns2 vpn api cdn static media images dev test wiki forum admin cpanel autoconfig autodiscover _dmarc _domainkey default._domainkey google._domainkey selector1._domainkey selector2._domainkey s1._domainkey s2._domainkey k1._domainkey ovh._domainkey mail._domainkey dkim._domainkey _autodiscover._tcp _imap._tcp _submission._tcp _smtp._tcp _acme-challenge; do
  for t in A AAAA CNAME MX TXT SRV; do q "$h.$D" $t; done
done
echo "# authoritative NS used: $NS1" >> "$OUT"
dig +time=3 +tries=1 AXFR "$D" @"$NS1" 2>&1 | grep -qiE 'Transfer failed|refused|REFUSED|connection timed out|no servers' && echo "# AXFR: refused (expected)" >> "$OUT" || echo "# AXFR: check manually" >> "$OUT"
wc -l < "$OUT"
