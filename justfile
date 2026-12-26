set dotenv-load := false

default:
    @just --list

# Install the locked development dependencies and the test browser
setup:
    bun install --frozen-lockfile
    bun run --bun playwright install chromium

# Build the extension and the helper into dist/
build:
    bun build.ts

# Build the archives of a release into dist/release/, on macOS
package: build
    bun package.ts

# Build both and register the helper with this computer's browsers
install *args: build
    dist/t3-page-feedback install {{ args }}

# Remove the helper's registration from this computer's browsers
uninstall:
    dist/t3-page-feedback uninstall

# Run the helper's command line
run *args:
    bun src/host/main.ts {{ args }}

storybook:
    bun run --bun storybook dev --port 6006

fmt:
    bun run --bun oxfmt --config oxfmt.config.ts .

fmt-check:
    bun run --bun oxfmt --config oxfmt.config.ts --check .
    just --fmt --check

lint:
    bun run --bun oxlint --config oxlint.config.ts --deny-warnings .

typecheck:
    node_modules/@typescript/native/bin/tsc --noEmit

unused:
    bun run --bun ts-unused check tsconfig.json

# Unit tests of the helper, the message rules and the panel's state
test-unit *args:
    bun test {{ args }}

# Component tests in Chromium
test-stories:
    bun run --bun playwright test --config playwright.storybook.config.ts

# The built extension, the helper and a stand-in for T3 Code, in Chromium
test-e2e *args: build
    bun run --bun playwright test {{ args }}

[parallel]
test: test-unit test-stories test-e2e

# Validate without modifying files
[parallel]
check: fmt-check lint typecheck unused test

# Run only the suites that changes since a commit can affect
test-affected base="origin/main":
    #!/usr/bin/env bash
    set -euo pipefail
    base=$(git merge-base {{ quote(base) }} HEAD)
    unit=0 stories=0 e2e=0
    while IFS= read -r path; do
        case "$path" in
            *.md | LICENSE | package.ts | .github/workflows/release.yml | .cleanup | .gitignore) ;;
            .storybook/* | playwright.storybook.config.ts | */stories/*.stories.tsx) stories=1 ;;
            */stories/*) unit=1 stories=1 ;;
            */__tests__/* | bunfig.toml) unit=1 ;;
            src/testing/e2e/* | playwright.config.ts | build.ts | buildHelper.ts) e2e=1 ;;
            src/testing/* | src/host/*) unit=1 e2e=1 ;;
            src/extension/panel/components/* | src/extension/panel/styles.css) stories=1 e2e=1 ;;
            src/extension/page/* | src/extension/panel/services/* | src/extension/background.ts | src/extension/manifest.json) e2e=1 ;;
            *) unit=1 stories=1 e2e=1 ;;
        esac
    done < <({ git diff --name-only --no-renames "$base"; git ls-files --others --exclude-standard; } | sort -u)
    [[ $unit == 0 ]] || just test-unit
    [[ $stories == 0 ]] || just test-stories
    [[ $e2e == 0 ]] || just test-e2e

# Remove ignored, reinstallable outputs and expired scratch files
clean:
    #!/bin/sh
    set -eu
    git config --no-includes --file .cleanup --list >/dev/null
    targets=$(git config --no-includes --file .cleanup --get-all clean.path) || test "$?" -eq 1
    printf '%s\n' "$targets" | while IFS= read -r target; do
        case "$target" in
            '') continue ;;
            /*|../*|*/../*|*/..|..|.|./*|*/./*) exit 1 ;;
            */) [ -d "$target" ] && [ ! -L "${target%/}" ] || continue ;;
            *) [ -f "$target" ] && [ ! -L "$target" ] || continue ;;
        esac
        git --literal-pathspecs clean -fdX -- "$target"
    done
    if [ -d .tmp ] && [ ! -L .tmp ] && git check-ignore -q -- .tmp/; then
        find .tmp -xdev -mindepth 1 -maxdepth 1 -type f -mtime +0 -ctime +0 \
            -exec git --literal-pathspecs clean -fX -- {} +
    fi
