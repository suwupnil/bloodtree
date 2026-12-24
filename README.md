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

Interleaved warm-cache runs (median of 3 runs each) on `aarch64` Linux (Ubuntu 24.04, glibc 2.39, Clang 18.1.3) comparing Homebrew `tree` v2.3.2 (194 KB unstripped) vs `bloodtree` (346 KB stripped) and `bloodtree-z` (261 KB stripped):

| Workload | Lines | Output | C `tree` | `bloodtree` | Speedup | `bloodtree-z` | Speedup | Match |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `/home/suwu -a` | 391,332 | 31.34 MB | 2,554.1 ms | **671.6 ms** | **3.80x** | 784.2 ms | 3.26x | Exact |
| `/home/suwu` | 44,322 | 3.13 MB | 241.5 ms | **66.9 ms** | **3.61x** | 78.0 ms | 3.10x | Exact |
| `/home/suwu -d` | 3,590 | 0.20 MB | 122.6 ms | **38.4 ms** | **3.20x** | 41.8 ms | 2.94x | Exact |
| `/usr` | 175,195 | 10.93 MB | 958.8 ms | **314.5 ms** | **3.05x** | 362.2 ms | 2.65x | Exact |
| `/usr -d` | 20,921 | 1.09 MB | 520.0 ms | **196.8 ms** | **2.64x** | 215.0 ms | 2.42x | Exact |
| `/home/suwu -p -s` | 44,322 | 4.22 MB | 252.9 ms | **133.8 ms** | **1.89x** | 155.0 ms | 1.63x | Exact |
| `/home/suwu --du` | 44,322 | 3.76 MB | 259.2 ms | **146.0 ms** | **1.78x** | 169.4 ms | 1.53x | Exact |
| `/home/suwu -J` | 47,519 | 3.43 MB | 202.6 ms | **120.5 ms** | **1.68x** | 135.8 ms | 1.49x | Exact |
| `/home/linuxbrew` | 3 | <0.01 MB | **0.9 ms** | 1.0 ms | 0.91x | 1.1 ms | 0.81x | Exact |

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
