# t3-page-feedback

A Chromium extension and a local helper that send page feedback to T3 Code threads. `README.md` describes the behavior users rely on; keep it true when behavior changes.

## Layout

- `src/protocol/`: messages between the extension and the helper, shared by both.
- `src/host/`: the helper. The browser starts it over native messaging, and it is an MCP client of T3 Code.
- `src/extension/page/`: the script injected into the page. It runs beside untrusted content.
- `src/extension/panel/`: the side panel. `PanelStore` holds all state; `services/` holds everything that touches `chrome.*`.
- `src/extension/feedback/`: pure rules for the project, the destination and the message.
- `src/testing/`: a stand-in for T3 Code, and the end-to-end suite that drives the built extension.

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
- **Uncertain delivery**: once a request may have reached T3 Code, a failure is `delivery-unknown`, not a failed send. T3 Code's `t3_thread_send_attachments` takes no retry key.
- **Browser origins**: T3 Code's MCP endpoint rejects requests that carry a browser `Origin`. Do not strip the header in the extension; the helper is the supported path.
- **Page access**: rely on `activeTab`. Do not add host permissions. Thread and project names stay in the panel and never reach the page.
- **Page content is untrusted**: `composeMessage` fences it and labels it as data.
- **Helper output**: standard output carries native messages. Write diagnostics to standard error.
- **Extension ID**: the `key` in `manifest.json` fixes the ID that the helper's registration allows. Change it together with `EXTENSION_ID`.
- **T3 Code tools**: `src/host/t3Schemas.ts` reads only the fields it needs. When T3 Code changes a tool, update `FakeT3Server` from the real tool's schema in the same change.

## Testing

- The end-to-end suite starts its own Chromium with a temporary profile and registers its helper there. Never point it at a real profile, credential store or T3 Code.
- Keep Playwright on the exact version in `package.json`; `.github/workflows/ci.yml` uses the matching container image.
