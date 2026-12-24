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

Interleaved warm-cache runs (median of 3 runs each) on `aarch64` Linux (Ubuntu 24.04, glibc 2.39, Clang 18.1.3) comparing Homebrew `tree` v2.3.2 (194 KB unstripped) vs `bloodtree` (346 KB stripped) and `bloodtree-z` (261 KB stripped). Workloads are described by directory/file counts rather than pathnames.

| Mode | Directories | Files | Lines | Output | C `tree` | `bloodtree` | Speedup | `bloodtree-z` | Speedup | Match |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Default (`-a`) | 47,937 | 343,625 | 391,564 | 31.35 MB | 2,560.3 ms | **676.4 ms** | **3.79x** | 786.9 ms | 3.25x | Exact |
| Default | 20,919 | 154,274 | 175,195 | 10.93 MB | 951.9 ms | **304.2 ms** | **3.13x** | 351.3 ms | 2.71x | Exact |
| Permissions & size (`-p -s`) | 20,919 | 154,274 | 175,195 | 15.27 MB | 992.8 ms | **546.5 ms** | **1.82x** | 631.3 ms | 1.57x | Exact |
| Disk usage (`--du`) | 20,919 | 154,274 | 175,195 | 13.43 MB | 1,030.9 ms | **611.0 ms** | **1.69x** | 698.1 ms | 1.48x | Exact |
| Directories only (`-d`) | 20,919 | — | 20,921 | 1.09 MB | 517.1 ms | **195.4 ms** | **2.65x** | 215.9 ms | 2.39x | Exact |
| Default | 8,113 | 56,155 | 64,270 | 4.15 MB | 351.6 ms | **101.8 ms** | **3.45x** | 123.4 ms | 2.85x | Exact |
| Default | 3,588 | 40,733 | 44,323 | 3.13 MB | 241.1 ms | **68.3 ms** | **3.53x** | 77.2 ms | 3.12x | Exact |
| JSON output (`-J`) | 3,588 | 40,733 | 47,520 | 3.43 MB | 208.1 ms | **121.3 ms** | **1.72x** | 138.1 ms | 1.51x | Exact |
| Default (`-a`) | 3,368 | 27,505 | 30,875 | 1.70 MB | 186.2 ms | **70.7 ms** | **2.64x** | 79.9 ms | 2.33x | Exact |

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
