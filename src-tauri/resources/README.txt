ITL XML Studio — Bundled Resources Directory
=============================================

During Windows CI builds (.github/workflows/windows-build.yml), this directory is populated with:
- bin/xmllint.exe and required runtime DLLs (from official PGP-signed MSYS2 mingw-w64-x86_64-libxml2)
- bin/SHA256SUMS.txt and bin/VERSION.txt
- licenses/libxml2/* (MIT License notice)
- schemas/itl-core-v0.1.xsd (Provisional ITL Core XML v0.1 schema)

No Node.js, Python, Rust, or separate xmllint installation is required on the end user's computer.
