# Software Bill of Materials (SBOM)

Generated directly from `package.json` and `src-tauri/Cargo.toml` (all permissive open-source licenses; no commercial Tiptap/XML/PDF SDKs or paid cloud APIs).

## Frontend & Publishing Runtime (`package.json`)
| Package | License | Role |
|---|---|---|
| `react`, `react-dom` | MIT | UI rendering |
| `zustand` | MIT | State management |
| `lucide-react` | ISC | Icons |
| `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | MIT | Drag-and-drop hierarchy |
| `@radix-ui/react-*` | MIT | Accessible UI primitives |
| `prosemirror-state`, `prosemirror-view`, `prosemirror-model`, `prosemirror-history`, `prosemirror-commands`, `prosemirror-keymap` | MIT | Structured rich-text XML editor |
| `pdfjs-dist` | Apache-2.0 | Bundled offline PDF preview viewer |
| `jspdf` (`^4.2.1`), `jspdf-autotable` (`^5.0.9`) | MIT | Binary PDF publishing & tables |
| `docx` (`^8.5.0`) | MIT | Editable OOXML Word generation |
| `jszip` (`^3.10.1`) | MIT (dual MIT/GPLv3) | Modular XML & `.itlworkspace` archives |
| `sql.js` | MIT | Optional WASM SQLite adapter |
| `clsx`, `tailwind-merge` | MIT | Class utilities |

## Native Desktop Backend (`src-tauri/Cargo.toml`)
| Crate | License | Role |
|---|---|---|
| `tauri` (`2`) | MIT / Apache-2.0 | Windows desktop shell & WebView2 bridge |
| `rusqlite` (`0.32`, bundled) | MIT | Embedded native SQLite + FTS5 |
| `quick-xml` (`0.36`) | MIT | Native XXE-safe XML & schema validator |
| `serde`, `serde_json` | MIT / Apache-2.0 | IPC serialization |
| `uuid` (`1`) | MIT / Apache-2.0 | Immutable UUID v4 generation |
| `sha2`, `hex` | MIT / Apache-2.0 | Checksums & integrity verification |
| `thiserror` (`1`) | MIT / Apache-2.0 | Structured error types |

## Vulnerability Audit Status
- Runtime production dependencies (`npm audit --omit=dev`): **0 vulnerabilities**.
- Remaining advisories exist strictly in dev-only test/bundler tools (`vitest`, `vite`, `jsdom`) requiring semver-major upgrades.
