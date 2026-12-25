---
name: animus-ui-stress-test
description: Give a page or component the worst content it could really get, and report what breaks. Use when the user asks to break it, stress-test it or find its edge cases.
---

# UI stress test

Pages get built around content that suits them. Find the content that doesn't.

## 1. List what the page shows

Note every value and where it comes from, including counts, dates, images and the length of each list. Find each one's real limits in the content schema and in the content itself. A value with no limit is already a finding.

## 2. Build the worst case

Make one set of content that mixes the problems across its items, as real content does. Every value has to be believable, because nobody fixes what can't happen.

- The longest and the shortest, and anything optional left out.
- No items, one item, and far more than there are today.
- An address with nowhere to break, a name with accents, one in another script, one that starts with an emoji.
- A picture that's very wide, very tall, see-through or missing.

Put it in through the data. Editing the markup would test your edit instead of the page. Let the user switch between real and worst with `?data=worst`, and keep it out of commits.

## 3. Look

Check it at its real width, at 320px, at the widest, and with text at twice the size. Look for things squashed, cut off, pushed out or wrapped where they shouldn't be, for "1 items", and for gaps where something is missing.

## 4. Report, then stop

Worst first, give the value, what it does and the fix. List separately what's the user's to decide, such as whether a long name wraps or gets cut, and say which you'd pick. Text can lose its end only when its start tells items apart. File names and addresses differ at the end, so they lose the middle, and numbers and dates are never cut.

Say what held up too, then wait for the user to choose what to fix. Take the test content out when they're done.
