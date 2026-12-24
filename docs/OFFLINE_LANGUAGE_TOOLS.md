# Offline Language & Grammar Tools

## Built-In Zero-Dependency Engine (Always Active)
`src/core/quality/inspector.ts` provides immediate offline ITL 5-C technical writing checks with zero extra runtime size:
- Correct: XML well-formedness, schema validity, duplicate consecutive words.
- Clear: sentence length (>25 words), passive voice hints, one-action-per-step hint.
- Consistent: standardized engineering units (`Nm`, `kg`, `h`), prohibited & preferred terminology (`TerminologyView.tsx`, with CSV import & export).
- Controlled: ambiguous wording alerts, missing figure/table captions, missing `<alt>` text.
- Careful: safety-critical placeholder checks (`VERIFY` / `TBD`).

## Optional Offline LanguageTool Language Pack
LanguageTool (LGPL-2.1) requires a JRE + language n-gram archives (~250+ MB), which would bloat the core 9.5 MB desktop installer excessively. Therefore:
- Core ITL XML Studio ships **`src/core/quality/languageToolAdapter.ts`**, disabled by default.
- Enforces **localhost-only URL restriction** (`127.0.0.1` / `localhost` / `::1`) so confidential documents are **never** transmitted externally without explicit administrator authorization.
- Organizations wanting full English/German/French grammar checking can deploy a local offline LanguageTool service via IT packaging and enable the endpoint in settings.
