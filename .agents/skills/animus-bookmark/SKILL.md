---
name: animus-bookmark
description: Save a post from X to Bookmarks. Use when the user asks to bookmark or save a post, gives an X link for Intel, or wants a saved post redone.
---

# Bookmark a post

X blocks scripts from its posts, so you read the post in a browser and `pnpm bookmark` does the rest: it gets the author and text from X's public embed, downloads the pictures, takes a still from each video, and writes the **Snapshot** and the list.

1. Open the post in the browser and run [`read-post.js`](read-post.js) in the page. It returns an object, or a sentence saying what's missing. X changes its page often, so when a result doesn't match what you see, read the page yourself, return the same fields, and fix `read-post.js`.
2. Copy that object, unchanged, into a JSON file in your temp folder. If `quotesAnotherPost` is true, do step 1 for the quoted post too, in a second file. If you can't open it from its card, run step 3 with one file and the error gives its address.
3. Run `pnpm bookmark <post.json> [quoted.json]`, one post at a time, because each run rewrites the list. An error says what to fix, and nothing is saved until it passes.
4. Look at the still of each video in `src/content/intel/bookmarks/<id>/`. It's the frame halfway through, and people recognize a post by its picture. If it's blank or shows nothing of the video, add `"still": <seconds>` next to that `"video"` and run it again.

Done when the command prints the whole post and every picture in it is in the folder.

If X asks for a login, ask the user to open the post in a browser where they're signed in. Reading the post is all this needs, so leave likes, follows and replies alone.

Add tags only when the user gives them: they go in `src/content/intel/bookmarks.ts`, on the post's line and in `tags`.
