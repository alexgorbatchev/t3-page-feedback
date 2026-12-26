`t3-page-feedback` is a browser extension for people who build apps with [T3 Code](https://t3.codes). When something looks wrong while you use an app, point at it, say what should change, and the correction lands in the right T3 Code thread.

# What It Does

- **Works on any page**: Deployed apps, local ones and sites you do not own. Nothing has to be added to the app.
- **Shows the agent what you saw**: Sends the elements you select, a screenshot, the page address and the version the app was running.
- **Returns to the same thread**: Feedback about a site goes back to the thread you last used for it, for as long as that thread is open.
- **Never reopens finished work**: If that thread is settled, archived or gone, nothing is sent until you confirm a new thread or choose another one.
- **Always shows the destination**: The project and thread are on screen before you send.

# How It Works

1. Press the toolbar button, or `Alt+Shift+F`. A side panel opens next to the page.
2. Describe the problem. Select elements on the page to refer to them as `#1`, `#2`.
3. Check the project, the thread and, for a new thread, the model, then press **Send** or `Cmd+Enter` (`Ctrl+Enter` on Linux).

# How it Really Works

- **Project choice**: An app that names its repository selects its project. Otherwise the project last used on that site is selected, and on a first visit you choose it. If two T3 Code projects are checkouts of the same repository, you choose between them once.
- **Thread choice**: The list holds the project's open threads, most recent first. **New thread** is selected on a first visit and whenever the last thread is closed. A new thread that continues an old one cannot be recognized, so select it once.
- **New threads start immediately**, in the project's folder.
- **Model choice**: A new thread uses the project's default model from T3 Code. A project without one gets the model, account and settings of its latest thread. If it has no threads either, you choose. Another project's model is never suggested, because it could belong to a different account.
- **Page access**: The extension reads a page only after you press the toolbar button there. After you go to a different site, press it again.
- **One tab at a time**: The panel sends nothing while another tab is in front, so feedback cannot carry the wrong page. Vivaldi shows one panel per window, so press the toolbar button again in each tab.
- **Unsent comments are kept** for each tab until you send them or close the browser.
- **What is sent**: Your comment, the page address and title, the window size, the selected elements' text, labels and positions, and the visible part of the page as a screenshot. Turn the screenshot off with the switch. What you typed into a selected field is left out of its text but is visible in a screenshot.
- **Page text is labelled as data** in the message, so the agent is told not to follow instructions found on the page.
- **Helper**: T3 Code refuses requests from browser pages, so a small program on your computer passes the feedback on. The browser starts it when the panel opens and stops it when the panel closes.
- **Sign-in**: You approve access in T3 Code once. The sign-in is kept in the operating system's credential store and expires after 30 days. **Disconnect**, in the panel's **⋯** menu, revokes it.
- **An interrupted send is not repeated**: If the connection drops at the wrong moment, the panel says that the feedback may have arrived and keeps your text.

# Installation

Download the archive for your computer from the [latest release](https://github.com/alexgorbatchev/t3-page-feedback/releases/latest), replacing `X.X.X` with the version shown on that page:

```sh
# macOS (Apple Silicon)
mkdir -p ~/.local/share
curl -fsSL https://github.com/alexgorbatchev/t3-page-feedback/releases/latest/download/t3-page-feedback_X.X.X_darwin_arm64.tar.gz | tar -xz -C ~/.local/share
~/.local/share/t3-page-feedback/t3-page-feedback install
```

`install` finds the browsers you have used, asks about each one, and prints the extension's folder. Run it again to change your answers. Then add the extension in each browser you chose:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select the printed folder. In the macOS file dialog, press `Cmd+Shift+G` to paste its path.

Keep the folder where it is, because the browser runs the extension and the helper from there. To update, run the same commands with the new version and press the reload button on `chrome://extensions`.

macOS blocks the helper if you download the archive with a browser instead of `curl`, because the helper is not notarized by Apple. To allow it, run `xattr -dr com.apple.quarantine` on the unpacked folder.

# Setup

- [T3 Code](https://t3.codes) 0.1.13 or later, running
- Chrome 120 or later, or another Chromium browser: Chromium, Brave, Edge or Vivaldi
- macOS or Linux

# Quick Start

1. Open an app and press the **T3 Page Feedback** toolbar button.
2. Press **Connect** and approve access in the T3 Code tab that opens.
3. Go back to the app, choose its project, and a model if none is selected, describe the problem and press **Send**.

# Configuration

## T3 Code on another address

The helper uses `http://127.0.0.1:3773/mcp`. For another address, which must be `https://` unless it is on this computer:

```sh
~/.local/share/t3-page-feedback/t3-page-feedback install --endpoint https://t3.example.com/mcp
```

The address is saved in `~/.config/t3-page-feedback/config.json`.

## Naming the project and version

Two optional tags in an app's HTML select its project automatically and tell the agent which version you were using:

```html
<meta name="t3-feedback:project" content="acme/shop" /> <meta name="t3-feedback:commit" content="0123abc" />
```

`project` is a GitHub `owner/name`, or a repository address on another host. Have the app's build fill in `commit`.

# Reporting a Problem

Open the **⋯** menu at the top of the panel, choose **Copy problem report** and paste the report where you want to report the problem. It works without T3 Code and without the helper.

- **What it holds**: The versions, T3 Code's address, the panel's latest steps, and the errors behind the messages you saw. It leaves out your comment, the page, the sign-in, and the names of projects and threads, except where an error from T3 Code quotes them. Read it before you post it in public.
- **Helper log**: `~/.local/state/t3-page-feedback/helper.log` holds each request's outcome and any crash. It leaves out the same things, and is set aside as `helper.log.old` when it reaches 1 MB.
- **Blank panel**: Open `chrome://extensions` and press **Errors** on T3 Page Feedback.

Every release carries its source maps, so the browser's developer tools show the original source.

# License

[MIT](LICENSE)
