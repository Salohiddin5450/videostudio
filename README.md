# videostudio: Lite Room

Lite Room is a browser-based color editor for photos and videos. Adjustments run on the GPU through WebGL, so you see changes live, even while a video is playing. There is no build step and no server: open `index.html`, or serve the folder with any static server.

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

## What it does

- **Open** a photo (JPEG, PNG, WebP) or a video (MP4, WebM). You can also drag a file onto the window. A drawn sample photo loads at start.
- **Light:** exposure, contrast, highlights, shadows, whites, blacks.
- **Color:** temperature, tint, vibrance, saturation. Each slider track shows the colors it changes.
- **Split toning:** separate hue and amount for shadows and highlights.
- **Detail and effects:** sharpen, clarity, fade, vignette, film grain.
- **Presets:** 9 built-in looks. Hover over one to preview it, then click to apply. Save your own (they are stored in this browser).
- **Compare:** view the edit, drag a split line between original and edited, or hold `\` to see the original.
- **History:** undo with `Ctrl/Cmd+Z` and redo with `Ctrl/Cmd+Shift+Z`. Double-click a slider to reset it.
- **Live histogram** of the edited image.
- **Export:** photos save as full-resolution JPEG. Videos are re-recorded with the grade applied (MP4 where the browser supports it, WebM otherwise), with audio included. *Save frame* exports the current video frame as a JPEG.

Media is limited to 4096 px on the long side, or the GPU's texture limit if that is smaller.
