(async () => {
  const wait = async (find) => {
    for (let i = 0; i < 40; i++) {
      const found = find();
      if (found) return found;
      await new Promise((done) => setTimeout(done, 250));
    }
  };
  const id = location.pathname.split("/")[3];
  // A reply's page starts with the posts it answers, and a quoted post is an article inside the post's own.
  const post = await wait(() =>
    [...document.querySelectorAll("article")].find(
      (article) => !article.parentElement.closest("article") && article.querySelector(`a[href$="/status/${id}"]`)
    )
  );
  if (!post) return "This page doesn't show the post.";
  const own = (selector) => [...post.querySelectorAll(selector)].filter((found) => found.closest("article") === post);

  const shown = own("div[lang]")[0]?.cloneNode(true);
  // X shows a shortened address, and the save script needs the full one.
  for (const link of shown?.querySelectorAll('a[href^="https://t.co/"]') ?? []) link.textContent = link.href;
  const text = shown?.textContent ?? "";

  const images = [];
  for (const media of own('img[src*="pbs.twimg.com/media/"], video')) {
    if (media.tagName === "IMG") {
      images.push({ src: media.src, alt: media.alt });
      continue;
    }
    // X only loads a video that's on screen, and its address is only in the list of what the page loaded.
    media.scrollIntoView({ block: "center" });
    const video = media.poster.match(/_thumb\/(\d+)\//)?.[1];
    const playlist = () =>
      performance
        .getEntriesByType("resource")
        .find(({ name }) => name.includes(`/${video}/`) && /\/pl\/[^/]+\.m3u8/.test(name))?.name;
    const file = media.src.startsWith("https:") ? media.src : await wait(playlist);
    if (!file) return "A video in this post didn't load. Play it, then run this again.";
    images.push({ video: file });
  }

  return {
    url: location.origin + location.pathname,
    avatar: own('img[src*="/profile_images/"]')[0]?.src,
    text,
    textLength: text.length,
    images,
    quotesAnotherPost: post.querySelector("article") !== null,
  };
})();
