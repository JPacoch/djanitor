# Security policy

## Read-only architecture

djanitor inspects local directories and generates cleanup scripts for manual execution. The server does not provide any endpoint to delete, overwrite, or move files on disk.

Generated Bash and PowerShell scripts:
- single-quote every path literally with no glob expansion
- skip symbolic links and junctions
- refuse to run against `/` or `$HOME`
- prompt interactively before removing files

## Supported versions

| Version | Supported |
| --- | --- |
| `v0.1.x` | Yes |

## Reporting a vulnerability

If you discover a security issue (for example path-quoting bugs in generated scripts, symlink traversal, or API exposure issues), please do not open a public issue.

Use [GitHub Security Advisories](https://github.com/JPacoch/djanitor/security/advisories/new) or reach out via [jakubpacocha.com](https://jakubpacocha.com) with reproduction steps. You can expect an initial response within a few days.
