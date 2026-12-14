---
title: iPhone and iPad
description: Install the PWA, share from Safari and edit existing bookmarks.
weight: 6
icon: ios_share
---
## Install on the Home Screen

Open your HTTPS instance in Safari and sign in. Tap Share, choose **Add to Home Screen**, enable **Open as Web App** where offered and tap Add. Launch keepsaked from the new icon. Sign in again if the standalone web app has its own session.

Use the Artifacts edition for a shared collection across Safari, the Home Screen app and other devices. iOS may isolate a browser preview's storage. The web app is online by design. The service worker shows a connection message when navigation fails. It never caches private API responses or queues writes.

## Create Save to keepsaked

This uses the same editor-first approach as [Josh Dick's Linkding workflow](https://joshdick.net/2025/01/23/how_i_use_linkding_on_ios.html). The shortcut passes a draft to your signed-in web view. It contains no credential. You decide when to commit.

1. In keepsaked, open **Settings → Copy iOS shortcut prefix**. The result ends with /#url= and uses your instance hostname.
2. In Apple Shortcuts create **Save to keepsaked**. Open Details, enable **Show in Share Sheet** and accept URLs and Safari Web Pages. Enable **Receive What’s On Screen** if you want to run it from the Action button.
3. Add **Get URLs from Input** using Shortcut Input. Add **Get Item from List** and select First Item. If the result is empty, use **Ask for Input** with the URL type or stop the shortcut.
4. Add **URL Encode** using the first URL. Name this magic variable EncodedURL. Encode the whole incoming address once, including any existing percent signs. Do not encode the keepsaked prefix.
5. Add **Text**. Paste the prefix followed immediately by the EncodedURL magic variable. Do not type brackets or a space. Use **URL** on that Text, then **Show Web View** (called Show Web Page on some versions) or **Open URLs** to use Safari.
6. Share a page, check the draft and tap **Save & commit**. Dismiss the web view after the SHA appears. Repeating the share opens Edit link for an exact matching URL.

## Capture Safari selections

Before the Text action, use **Get Type** on Shortcut Input. For a Safari Web Page, use **Get Details of Safari Web Page** twice to obtain Name and Page Selection. Convert the selection to plain text. URL Encode each value separately. For other input types use empty text for both variables. In the Safari branch prefer the page's URL property over any URL that happens to be inside selected text.

Assemble this template with magic variable tokens in place of the brackets.

```text
https://bookmarks.example.com/#url=[EncodedURL]&title=[EncodedName]&description=[EncodedSelection]
```

Only new bookmarks receive shared titles and notes. If the URL is already saved, the editor loads the stored title, tags and note unchanged. The app keeps query strings and fragments as part of the URL. A tracking parameter can therefore create a distinct bookmark.

## Troubleshooting

- Sign in to the same hostname in Safari first. If an Access redirect loses the draft, share again after login. Open URLs is the fallback if the embedded view cannot complete sign-in.
- If text after an ampersand disappears, check the individual URL Encode actions. Treat the selection as private. Fragments stay out of normal HTTP requests but can appear in local history or the clipboard.
- Assign the shortcut in Settings → Action Button → Shortcut. Some apps provide no on-screen web address. Use the Share Sheet in those apps.
- For a search shortcut, URL Encode the search text and open /#q= followed by that value. For example, /#q=%23unix opens the unix tag filter.
