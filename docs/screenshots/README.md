# Screenshots

Images referenced from the README live in this folder, one file per screen, named after what they show (`main.png` for the desktop valley, `mobile.png` for the phone layout). They are captured from the running application (dev server or production build, it does not matter which) at desktop and phone viewports, and replaced when the interface changes enough that the old picture would mislead.

At the time of writing the folder holds two captures of a live colony a few seconds into an 8x run: amber highways between nest, rocks and food piles on desktop, and the phone layout with Time controls above the valley. When a screen changes, recapture it rather than editing the old image: a screenshot that shows a control the product no longer has is worse than none, because the README is the first thing a new visitor believes about the interface.

To recapture: run `npm run dev`, open the page, let the colony run at 8x for a few seconds so trails form, and save the viewport image here under the same name the README references. For the mobile capture use a phone-width viewport with the Time panel above the valley. Keep files reasonably small; if a capture grows past comfortable repository size, prefer a tighter crop of the relevant panel over a full-window shot.
