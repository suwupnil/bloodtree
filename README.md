# bloodtree

[![CI](https://github.com/suwupnil/bloodtree/actions/workflows/ci.yml/badge.svg)](https://github.com/suwupnil/bloodtree/actions/workflows/ci.yml)
[![Release](https://github.com/suwupnil/bloodtree/actions/workflows/release.yml/badge.svg)](https://github.com/suwupnil/bloodtree/actions/workflows/release.yml)

A fast, drop-in rewrite of Homebrew `tree` v2.3.2 in pure [Blood](https://github.com/anomalyco/blood) (`v0.0.22`). Zero `.c` files, zero `unsafe` blocks, zero external package dependencies, dynamically linked only against `libc`.

## Install

### Homebrew (macOS & Linux)

```sh
brew install suwupnil/tap/bloodtree
```

### Build from source

Requires [Blood](https://blood-lang.org) `v0.0.22` and Clang 16+:

```sh
git clone https://github.com/suwupnil/bloodtree.git
cd bloodtree
blood load .
blood check .
# Fastest build (~346 KB stripped, LLVM -O3 + full LTO)
blood build --release --lto full bloodtree.main -o bloodtree
# Smallest build (~261 KB stripped, LLVM -Oz + full LTO)
blood build --release --opt z --lto full bloodtree.main -o bloodtree-z
```

## Benchmarks

Interleaved warm-cache runs (median of 3 runs each) on `arm64` macOS (macOS 27.3, Apple M3) comparing Homebrew `tree` v2.3.2 (109 KB) vs `bloodtree` v0.1.0 (375 KB release binary). Workloads are described by directory/file counts rather than pathnames.

| Tree size & mode | Lines | Output | C `tree` | `bloodtree` | Speedup | Match |
|---|---:|---:|---:|---:|---:|---|
| 28,117 dirs, 226,414 files (`-a`) | 254,533 | 21.35 MB | 6,148.5 ms | **2,156.2 ms** | **2.85x** | Exact |
| 25,984 dirs, 221,409 files | 247,395 | 20.81 MB | 4,546.4 ms | **2,021.7 ms** | **2.25x** | Exact |
| 25,984 dirs (`-d`) | 25,986 | 1.67 MB | 5,897.7 ms | **2,625.5 ms** | **2.25x** | Exact |
| 890 dirs, 19,268 files | 20,160 | 0.97 MB | 281.6 ms | **140.8 ms** | **2.00x** | Exact |
| 16,671 dirs, 25,969 files | 42,642 | 2.87 MB | 655.7 ms | **403.5 ms** | **1.63x** | Exact |
| 5,079 dirs, 26,391 files (`-a`) | 31,472 | 2.36 MB | 373.7 ms | **252.7 ms** | **1.48x** | Exact |
| 25,984 dirs, 221,409 files (`-p -s`) | 247,395 | 26.94 MB | 8,450.8 ms | **6,697.7 ms** | **1.26x** | Exact |
| 25,984 dirs, 221,409 files (`--du`) | 247,395 | 24.34 MB | 8,933.4 ms | **8,570.2 ms** | **1.04x** | Exact |
| 25,984 dirs, 221,409 files (`-J`) | 272,684 | 23.08 MB | 7,876.7 ms | **7,598.7 ms** | **1.04x** | Exact |

## Parity

82/82 differential parity tests against Homebrew `tree` v2.3.2 pass byte-for-byte (stdout, stderr, exit codes), covering plain text, JSON (`-J`), XML (`-X`), HTML (`-H`, `-T`, `--nolinks`, `--hintro`, `--houtro`, `-R`), OSC 8 hyperlinks, `.gitignore`/`--gitfile`, `.info`/`--infofile`, `--fromfile`/`--fromtabfile`/`--fflinks`, `--acl`, `--selinux`, `STDDATA_FD`, `--opt-toggle`, `--condense`, `--compress`, all 17 charset tables, `TREE_COLORS`/`LS_COLORS`/`NO_COLOR`/`CLICOLOR`/`CLICOLOR_FORCE`, `-l` cycle detection, `-x`, and locale escaping.

## Layout

- `package.blood` — manifest and `TreeSys` libc symbol allowlist
- `main.blood` — entry point, `STDDATA_FD`, output setup, exit codes
- `options.blood` — full CLI flag parser (`--opt-toggle`, `--help`, `--version`)
- `sys.blood` — `TreeSys` extern service, 256 KiB buffered `OutBuf`, lazy `/etc/passwd` & `/etc/group` cache, date/xattr/path helpers
- `charset.blood` — all 17 `unix-tree` line-drawing charset tables
- `color.blood` — `TREE_COLORS` / `LS_COLORS` / `NO_COLOR` / `CLICOLOR` parser and ANSI emitter
- `pattern.blood` — `patmatch`, `.gitignore` stack, `.info` comment stack
- `model.blood` — `Entry`, `Totals`, `InoSet`, sorting (`name`, `version`, `size`, `mtime`, `ctime`, `none`, `--dirsfirst`, `--filesfirst`)
- `walk.blood` — `getdents64` + `DirFd` zero-`lstat` walker, `unix_getfulltree`, `--fromfile`/`--fromtabfile`, `-R`
- `format.blood` — plain, JSON, XML, and HTML renderers

## License

MIT © 2026 [suwupnil](https://github.com/suwupnil)
