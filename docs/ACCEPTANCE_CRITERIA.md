# Acceptance Criteria Status

| Test | Scenario | Status |
|---|---|---|
| Test 1 | Create book from scratch, persist & reopen | Verified via store/repo persistence |
| Test 2 | Reuse chapter across books | Automated test PASS target |
| Test 3 | Reuse individual block in 3 books with unique placement IDs | Automated test PASS target |
| Test 4 | Revision protection (released Book A on r1, Book B on r2) | Automated test PASS target |
| Test 5 | Complete book compilation & variable resolution | Automated test PASS target |
| Test 6 | Circular reference detection & publish blocking | Automated test PASS target |
| Test 7 | Multi-format export (PDF, DOCX, XML, Modular ZIP, HTML) | Automated test PASS target |
| Test 8 | Lossless XML round-trip preserving custom elements/namespaces | Automated test PASS target |
| Test 9 | Product variant applicability filtering & conflicts | Automated test PASS target |
| Test 10 | Multilingual compilation flags outdated/missing translations | Automated test PASS target |
| Test 11 | 500-page & 1,000-page performance benchmark | Pending dedicated benchmark run |
| Test 12 | `.itlworkspace` backup & restore integrity | Automated test PASS target |
| Test 13 | Offline standalone operation | Verified (zero external APIs/CDNs) |
| Test 14 | Security (XXE, XSLT, path traversal, Zip Slip, SVG) | Automated test PASS target |
| Test 15 | Windows MSI/NSIS clean install & uninstall | Pending Windows runner (`.github/workflows/windows-build.yml` configured) |
