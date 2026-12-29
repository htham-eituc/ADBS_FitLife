# FitLife phase III report

`main.tex` is the entry point for the phase III physical database design,
implementation, experiments and application report. In VS Code with LaTeX
Workshop, press Ctrl+Alt+S to build using pdfLaTeX. The recipe runs twice to
update references and writes the PDF and intermediate files to `build/`.
The source uses Vietnamese UTF-8 text and requires pdfLaTeX and the packages
in `main.tex`.

From this directory, the equivalent command is (run twice):

```powershell
pdflatex -interaction=nonstopmode -file-line-error -halt-on-error -output-directory=build main.tex
```

The report retains the earlier logical design reconstructed from
`Assets/phase-2-reference.pdf`. Section 2 embeds the original workflow pages;
`Content/2-QuyTrinh.tex` is an older, incomplete version and is not included
in the build. The editable chapters describe the current business rules,
physical design, SQL Server installation, benchmarks and application.

Chapter 9 combines physical design with its implementation: installation,
scenario mapping, indexes, partitions, summary data/views, procedures, triggers
and transactions. SQL filenames appear only in its installation subsection.
See [database installation](../database/migrations/README.md) for runnable setup
instructions.

Chapter 10 contains experiments in the existing thematic order. Each uses a
question, change, result table, short conclusion and limitation. Measurements
and screenshots remain those originally captured. Chapters 11 and 12 contain
the application and project evaluation. The source filenames retain their
earlier numbers; LaTeX assigns the displayed section numbers automatically.
