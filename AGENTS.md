# t3-page-feedback

A Chromium extension and a local helper that send page feedback to T3 Code threads. `README.md` describes the behavior users rely on; keep it true when behavior changes.

## Layout

- `src/protocol/`: messages between the extension and the helper, shared by both.
- `src/host/`: the helper. The browser starts it over native messaging, and it is an MCP client of T3 Code.
- `src/extension/page/`: the script injected into the page. It runs beside untrusted content.
- `src/extension/panel/`: the side panel. `PanelStore` holds all state; `services/` holds everything that touches `chrome.*`.
- `src/extension/feedback/`: pure rules for the project, the destination and the message.
- `src/testing/`: a stand-in for T3 Code, and the end-to-end suite that drives the built extension.

## Building

Development needs macOS or Linux, [Bun](https://bun.com) 1.5 or later and [`just`](https://just.systems). Run `just setup` once, then `just install` to build into `dist/` and register that build with this computer's browsers.

## Checks

| Change                                                   | Command                                                         |
| :------------------------------------------------------- | :-------------------------------------------------------------- |
| One unit test                                            | `just test-unit <path>`                                         |
| Component or its story                                   | `just test-stories`                                             |
| Page script, `chrome.*` service, helper wiring, manifest | `just test-e2e [-g "<name>"]`                                   |
| Finished change                                          | `just fmt-check lint typecheck unused` and `just test-affected` |

Unit, story and end-to-end suites each enforce 90% line and function coverage of the code they own.

## Contracts

- **Destination**: never send to a closed thread and never pick another one silently. `T3Connection` checks that the thread is open immediately before sending; a closed one returns `thread-closed` and the person decides.
- **Model**: T3 Code refuses a new thread without a model when the project has no default. Suggest one only from the same project, and otherwise make the person choose, because T3 Code can hold several accounts. T3 Code's MCP tools do not reveal a default model that is set for all projects.
- **Uncertain delivery**: once a request may have reached T3 Code, a failure is `delivery-unknown`, not a failed send. T3 Code's `t3_thread_send_attachments` takes no retry key.
- **Browser origins**: T3 Code's MCP endpoint rejects requests that carry a browser `Origin`. Do not strip the header in the extension; the helper is the supported path.
- **Page access**: rely on `activeTab`. Do not add host permissions. Thread and project names stay in the panel and never reach the page.
- **Vivaldi**: it shows one panel per window, leaves it beside other tabs, reloads it when the person returns to its tab, and captures a page without a background on black. `requireVisible`, the saved draft and `paintBackground` exist for these. The end-to-end suite runs Chromium only, so try changes to them in Vivaldi as well.
- **Page content is untrusted**: `composeMessage` fences it and labels it as data.
- **Helper output**: standard output carries native messages. Write diagnostics to the helper log, because the browser discards standard error.
- **Problem reports**: never put the comment, page content or a token in a report or the helper's log. Record errors through `describeError`, not by inspecting them.
- **Helper environment**: the browser starts the helper without the shell's variables. Do not read `XDG_*` or other variables for anything the helper uses.
- **Extension ID**: the `key` in `manifest.json` fixes the ID that the helper's registration allows. Change it together with `EXTENSION_ID`.
- **T3 Code tools**: `src/host/t3Schemas.ts` reads only the fields it needs. When T3 Code changes a tool, update `FakeT3Server` from the real tool's schema in the same change.

## Releasing

1. Set the version in `package.json`, the only place that holds it, and push to `main`.
2. Tag that commit with an annotated `v<version>` whose message is the release notes: `git tag -a --cleanup=verbatim -F <notes> v<version>`. Push the tag.

The release workflow runs every check on the tagged commit, builds the archives on macOS and publishes them. `just package` builds the same archives locally.

## Diagnosing a report

- The report and the log name the commit. Check it out before reading their stacks.
- Helper stacks name original files and lines. Panel stacks name positions in the built chunk; resolve them with the `.map` files of that release.

## Testing

- The end-to-end suite starts its own Chromium with a temporary profile and registers its helper there. Never point it at a real profile, credential store or T3 Code.
- Keep Playwright on the exact version in `package.json`; `.github/workflows/ci.yml` uses the matching container image.
