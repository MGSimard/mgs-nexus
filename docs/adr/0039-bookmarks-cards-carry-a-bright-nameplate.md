# Bookmarks cards carry a bright nameplate

A Bookmarks card is three blocks stacked with no gap: the images, a nameplate, and a dark body with the text, date and tags. What a card shows, its order and its colour source stay as in ADR-0035.

- **The nameplate** is a bright tone of the card's hue with dark text. The author's avatar is a 4rem square flush with its left edge. The name and handle are kept shorter than the avatar, so a one-line name leaves no strip of plate under it. When a name wraps, the plate grows and the avatar stays square, because stretching it would crop faces and logos.
- **The body** is a dark tone of the same hue. On hover the plate's colour floods down over it in 220ms and the text turns dark, so plate and body become one block. It leaves in 160ms. This replaces the light outline on hover. Keyboard focus keeps the site's ring (ADR-0030).

Chosen from an /emil-prototype run on the Bookmarks cards, with the Marathon, Cyberpunk 2077 and neo-industrial references as the mood.

## Considered Options

- **The card before this**, one flat mid-tone with the avatar inset and an outline on hover: plain, and the author didn't stand out while scanning.
- **The image breaking into pixels above the nameplate**, always there or clearing on hover: tried both ways, and turned down once seen at rest on every card. It also covered up to 80px of each image.
- **A reticle that moves between cards while the rest dim**: not picked. It did nothing on touch.
- **A cut bottom corner on the body, and a hatched strip at the end of the nameplate**: both removed as decoration.
- **A 4px gap between the nameplate and the body**: it read as a drop shadow, and left a dark line through the card on hover.
