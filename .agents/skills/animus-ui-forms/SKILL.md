---
name: animus-ui-forms
description: Build or fix fields, search boxes, checkboxes and buttons. Use when people type, choose or send something.
---

# UI forms

Use the project's own components first, and `DESIGN.md` for how each state looks.

- **Enter sends it.** That takes a real `<form>`, even around a single field. Where Enter starts a new line, Ctrl or Cmd with Enter sends.
- **The label stays in view.** A placeholder disappears just when it's needed. Pressing the label, the box or the gap between them all does the same thing.
- **Complain late and forgive early.** Check a field when the user leaves it or sends the form. Once it's marked wrong, clear the mark the moment it's right.
- **An error sits by its field and says how to fix it.** What they typed is still there after a failure.
- **Sending shows that it's working** and can't happen twice.
- **The phone shows the right keyboard.** Set `type`, `inputmode`, `autocomplete` and `enterkeyhint`. Turn spellcheck and autofill off for codes, handles and search, and leave them on for names, addresses and payment.
- **An icon inside a field doesn't swallow the press.** It lets the press through, or puts the cursor in the field.
- **Search keeps up.** Filter what's already on the page with every letter. When a server has to answer, wait about 300ms after the last letter, and drop any answer that arrives after a newer one.
- **Something that can't be undone asks first.** Offering an undo is better. Either way, keep the delete button away from the safe one.
- **A copy button says it worked**, or people press it again.
- **Fill in what's already known.**
