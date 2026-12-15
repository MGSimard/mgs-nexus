# Large galleries show a position, not dashes

A carousel with more than 20 images, on a Dossier or in the image viewer, shows "14 of 65" where the dashes would be. ADR-0037 keeps a number for the place in a sequence when nothing else shows it.

The dashes share one row, so each one gets narrower as a gallery grows. With Marathon's 65 images on a 390px phone, a dash was under 1px wide and its tap target about 5px. At 20 images a dash is still 7px wide on that phone.

Previous, Next, swipes and the arrow keys page through both kinds. Only the dashes can jump straight to an image. On a reference page, pressing an image opens the viewer on it.

On narrow screens the Dossier's dashes take a row 2.75rem tall, the same as the viewer's.
