# FitLife phase II report

`main.tex` is the entry point. In VS Code with LaTeX Workshop, press Ctrl+Alt+S
to build using pdfLaTeX. The recipe runs twice to update references and writes
the PDF and intermediate files to `build/`. Delete `build/` to clean generated
files. The source uses Vietnamese UTF-8 text and requires pdfLaTeX and the
packages in `main.tex`.

The report was reconstructed from `Assets/phase-2-reference.pdf`. Sections 1,
3, 4, 5 and 6 are editable LaTeX; the section 4 ERD is an image extracted from
the reference. The original PDF pages for section 2 are embedded to preserve
the current workflow descriptions and swimlane diagrams. They are not editable
as LaTeX. `Content/2-QuyTrinh.tex` is an older, incomplete version and is not
included in the build; its business rules and diagrams must be reconciled with
the reference before it can replace the embedded pages.

The document reconstructs the phase II reference, not the later physical
database implementation. Pagination and formatting can differ from the PDF.
