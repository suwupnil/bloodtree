# bloodtree — Blood Rewrite of Homebrew `tree` v2.3.2

* **Author:** suwupnil
* **Date:** 2026-12-24

## Overview

`bloodtree` is a Blood (`anomalyco/blood` `v0.0.22`) rewrite of `/home/linuxbrew/.linuxbrew/bin/tree` (v2.3.2, Steve Baker). It targets byte-for-byte output and exit-code parity across the full Linux v2.3.2 CLI surface (all 55+ flags, `--acl`, `--selinux`, `-H`, `--fromtabfile`, `STDDATA_FD`, all 17 legacy charsets, `.gitignore`, `.info`, OSC 8 hyperlinks, JSON, XML, HTML, plain text) while running faster than Homebrew `tree` on `/home/suwu` and shipping a small stripped native binary.

## Measured Baselines (`aarch64`, Ubuntu 24.04, glibc 2.39, Clang 18.1.3)

* **Reference binary** (`/home/linuxbrew/.linuxbrew/Cellar/tree/2.3.2/bin/tree`): `194 KB` unstripped (`text` 87,357 B, `.text` 46,104 B, `data` 5,680 B, `bss` 22,600 B), dynamically linked to `libc.so.6`.
* **Reference speed** on `/home/suwu`: `tree -L 3 /home/suwu` = `0.003s` (323 lines); `tree /home/suwu` = `0.425s` (44,297 lines, 3,275,780 bytes).
* **Blood minimal binary** (`hello` on `v0.0.22`, `linux-arm64`): `74 KB` (`--release`), `57 KB` (`--release --opt z --lto thin`), dynamically linked to `libc.so.6`.

## Analysis

### Why C `tree` spends `0.425s` on `/home/suwu`
1. Calls `lstat()` on every directory entry even when no metadata, color, symlink, or sort flag needs `struct stat` (44K+ full-path `lstat` syscalls).
2. Uses glibc `opendir`/`readdir` with full-path string formatting (`dirname + "/" + name`) instead of `DirFd` + `getdents64` + relative `fstatat`/`statx`.
3. Single-threaded directory traversal and per-line `fprintf`/`fputc` stdio locking.
4. Linked-list hash buckets of size 256 for `(dev, ino)` cycle detection and `uid`/`gid` caching.

### Architectural Design
* **Pure `.blood` source, zero `.c` files, zero `unsafe` blocks**: uses `std.os.DirFd`, `std.os.DirCursor` (`getdents64`), `std.os.StatxBuf`/`CStat`, `std.sys.Stdio`, `std.sys.Env`, and one minimal `extern service TreeSys` (`ffi: Ffi { symbols: [...] }`) for Linux libc calls not yet in `std` (`strcoll`, `strverscmp`, `setlocale`, `localtime_r`, `strftime`, `time`, `listxattr`, `getxattr`, `readlinkat`, `realpath`, `gethostname`, `fcntl`, `isatty`, `open`, `write`, `close`).
* **User/group resolution**: parses `/etc/passwd` and `/etc/group` lazily once per run into `Map<u32, str>` (zero NSS overhead, zero pointer dereferences, falls back to numeric ID string).
* **Zero-`lstat` fast path**: when flags require only entry name and `d_type` (`!colorize`, no metadata flags, no `-F`, no `-t`/`-c`/`-S`/`--sort=size`, no `-x`/`-l`, no `--acl`/`--selinux`), `bloodtree` skips `fstatat` completely except for `DT_UNKNOWN` and `DT_LNK`.
* **Parallel directory read + deterministic render**: for trees above a small fanout threshold, reads subdirectories in parallel across CPU cores via `std.tasks`, then renders in exact sorted order into a reusable `std.bytes.Bytes` output buffer flushed in large chunks (`>= 256 KB`).
* **Binary size lever**: zero external package dependencies, compiled with `blood build --release --lto thin` (comparing `--opt 3` vs `--opt z` and stripped size against `194 KB`).

### Trade-offs & Risks
* **Pre-alpha toolchain**: `anomalyco/blood` `v0.0.22` has no 1.0 stability guarantees and documented ownership-checker gaps.
* **Pure-Blood NSS trade-off**: `/etc/passwd` + `/etc/group` parsing avoids C pointer reads and `unsafe`, matching local Unix users; LDAP/SSSD users not in local files would render as numeric UIDs/GIDs.
* **Locale edge cases**: `nl_langinfo(CODESET)` is approximated from `LC_ALL`/`LC_CTYPE`/`LANG`; `strcoll` and `strftime` delegate directly to glibc for OS parity.
* **Parallelism on 2-core host**: this host has 2 vCPUs; the biggest speedups on `/home/suwu` come from eliminating unnecessary `lstat()` calls, `DirFd`-relative `openat`/`getdents64`/`statx`, buffered `write()`, and zero-copy dirent handling, with 2-core parallelism overlapping syscall/IO wait on deeper trees.

## Goals vs. Non-Goals

* **In-Scope Goals:**
  * All `tree` v2.3.2 CLI flags and `--opt-toggle` behavior.
  * Plain text, JSON (`-J`), XML (`-X`), HTML (`-H`, `-T`, `--nolinks`, `--hintro`, `--houtro`, `-R`), OSC 8 hyperlinks.
  * `.gitignore` / `--gitfile`, `.info` / `--infofile` / global info, `--fromfile` / `--fromtabfile` / `--fflinks`.
  * All 17 charset linedraw tables, `TREE_COLORS` / `LS_COLORS` / `NO_COLOR` / `CLICOLOR` / `CLICOLOR_FORCE` / `STDDATA_FD`.
  * `--acl`, `--selinux`, `-x`, `-l` cycle detection, `--du`, `--prune`, `--matchdirs`, `--condense`, `--compress`.
  * Parity test suite diffing stdout/stderr/exit codes directly against `/home/linuxbrew/.linuxbrew/bin/tree`.
  * Wall-clock benchmark on `/home/suwu` and stripped binary size measurement vs `194 KB`.
* **Out-of-Scope Non-Goals:**
  * Windows/OS2 (`__EMX__`) code paths.
  * Solaris doors/ports (`S_IFDOOR`, `S_IFPORT`).
  * External `pkg/*` dependencies.

## Alternatives Weighed

* **C shim (`c_sources`) for `getpwuid`/`getgrgid`/`nl_langinfo`**: deferred in favor of pure `.blood` + `extern service` to match Blood's zero-`.c`, zero-`unsafe` convention.
* **Wrapping `pkg/walk`**: rejected because `pkg/walk` adds dependency weight (binary size) and implements `rg`/`fd`-style gitignore/hidden semantics that diverge from `tree` v2.3.2's exact `filter.c` quirks.
* **Single-threaded only**: rejected as the sole path because `std.tasks` lets us overlap `openat`/`getdents64` on deeper directory trees while keeping identical deterministic output.

## Key Decisions & Staging

1. Module layout: `package.blood`, `sys.blood`, `charset.blood`, `color.blood`, `pattern.blood`, `model.blood`, `options.blood`, `walk.blood`, `format.blood`, `main.blood`.
2. Build command: `blood build --release --lto thin` (benchmark `--opt 3` vs `--opt z` for speed vs size).
3. Verification: differential test script comparing `bloodtree` vs `/home/linuxbrew/.linuxbrew/bin/tree` across flags and edge cases, plus timing and size comparison on `/home/suwu`.
