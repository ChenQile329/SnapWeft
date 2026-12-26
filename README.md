<img src="docs/assets/mark.svg" width="64" alt="SnapWeft">

# SnapWeft

**See how your local web page changed between Git commits.**

[简体中文](README.zh-CN.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

Save a file and SnapWeft revisits your local page in Chrome. It keeps visually distinct snapshots in a timeline so you can find when a button disappeared or compare layouts you tried before committing.

![Revisiting the moment a sidebar covered the New Course button and the layout fix that followed](docs/assets/demo.gif)

*Recorded with the synthetic course board. Local paths are hidden. The dashboard currently uses Simplified Chinese.*

## Try it locally

Use Node.js 22.23.2, npm and Google Chrome. Windows is the tested platform. Run these commands from the repository root after downloading the source.

```sh
npm ci --ignore-scripts
npm run demo
```

1. Open the **private link** printed in the terminal. Keep it out of screenshots and logs you share.
2. Click **预览页面** (Preview). Check that the avatar is covered, then click **确认并开始记录** (Start).
3. In the terminal, enter `2`, then `3`, then `4`. Press Enter and wait for a snapshot after each change. Watch the sidebar cover the button and the next layout restore it.
4. Select a thumbnail or use the arrow keys. Click **最新** to follow new snapshots. Type `q` in the terminal to quit.

The demo uses port 4174 and writes synthetic files under `artifacts/demo`. Closing the dashboard tab leaves recording active.

## Watch a project

Start your own development server first. Replace the directory and URL with your own. Use a trusted test page with synthetic data that is safe to reload repeatedly.

```sh
npm run lens -- --root "./my-app" --url "http://127.0.0.1:5173/"
```

Add `--mask ".user-avatar"` to cover one visible element. The selector must match exactly once. Review the preview before recording. If masking fails during capture, recording pauses. Use **立即捕获** for a manual snapshot, **暂停** to pause and **恢复** to resume. Stop the process with Ctrl+C.

- **Capture.** After roughly 1.2 seconds without file changes, a fresh browser context loads the page at 1280 × 720. Similar frames are skipped. Small or short-lived changes can be missed.
- **Scope.** One loopback URL without query parameters, fragments or redirects. The browser does not reuse your login. Cross-origin resources and WebSockets are blocked, so some apps will render differently.
- **Storage.** Images and thumbnails are stored unencrypted in SQLite. On Windows the default is `%LOCALAPPDATA%/SnapWeft/projects`. Existing VibeLens databases remain in their original directory. Reuse the same project path, URL and mask to revisit history. Recording pauses near 1 GB per project.
- **Privacy.** A mask covers only the selected region. Keep sensitive data out of the page. Do not share the dashboard URL, databases or unreviewed captures.
- **Limits.** Snapshots preserve pixels. They cannot restore source files. Video export is currently a separate synthetic demo.

## Compare snapshots

Once you have two snapshots, select one and click **对比快照**. Pick A and B by timestamp or use **载入更早快照** for older entries. Switch between **并排** (side by side), **滑块** (wipe, also works with arrow keys) and **变化高亮** (highlight). **交换** swaps the images. Press Escape to return to the timeline.

The browser counts a pixel as changed if any RGB channel differs by at least 24 out of 255. With masking enabled, it excludes pixels matching the mask color in either image. This can also exclude page content of that color. The percentage measures visual changes, including dynamic content. It does not establish whether a change is a bug.

## Verify the build

| Command | Coverage |
| --- | --- |
| `npm run test:lens` | Timeline, rapid saves, duplicate suppression, masking, pause and restart |
| `npm test` | Five synthetic layouts, button hit testing and a six-second comparison clip |
| `npm start` | Interactive sample board on port 4173 |

The video test needs FFmpeg with libx264, xfade and ssim, plus ffprobe. Find the generated HTML comparison and MP4 under `artifacts`. Node 22 may print an experimental SQLite warning.

## Contribute

Try the demo and report a reproducible case using synthetic data. The [contribution guide](CONTRIBUTING.md) covers development and testing. SnapWeft is distributed under the [MIT License](LICENSE).
