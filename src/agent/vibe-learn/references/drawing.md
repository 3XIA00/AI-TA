# Rules for drawing

The job of a picture is to let the learner see the model at a glance: which few things there are, how they connect, and which rule holds. The form is open and you design it: a scene, a route, a cross-section, a magnifying glass, one layer inside another, sizes drawn to scale, before and after, a small comic strip frame by frame. Draw it whichever way lets them see that model, and do not make every picture look the same.

## Which tool to draw with

Use the tools this session has, and think of them in this order:

1. **A tool that shows a picture or widget directly in the conversation** (inline SVG / HTML): the default. SVG for a static picture; HTML for a picture paged through step by step and for an interactive widget.
2. **A tool that publishes a separate page**: when the content is to be kept and looked at again, or does not fit on one screen.
3. **Writing a file**: when neither of the first two exists, or when they want it saved. Write an HTML file that depends on no outside resource into the current folder.
4. **Drawing a chart with code** (matplotlib, if their environment has Python): only for the shape, distribution or curve of real data, not for drawing a concept.

Where a tool has its own instructions or design rules, follow those first (colour variables, light and dark, sizes). The rules below govern what to draw and how to write the words.

## What every picture must keep to

- **Position, size, containment, arrows and colour must each stand for something in the model.** No decoration without meaning.
- **One picture explains one model.** Draw a second only when one really cannot explain it; two at most.
- **Mark the single most important place with the accent colour**, and only that one place.
- **The words in a picture must be understood at once, not compressed into code.** Someone starting from nothing, reading only the words in the picture and not the body text, can follow them:
  - Write whole sentences that say who does what and why. Write "The destination IP is not on the local network, so it is handed to the default gateway by the default route", not "other → router".
  - Do not use →, / or = inside the words to show a relation. Draw the relation with real arrows and positions in the picture. Do not use words that have to be guessed, such as "other" or "local".
  - Label the things in a picture with their real names (the terms), followed underneath by a small note in plain language. Write the real name "DNS server", not only the comparison "phone book".
  - Nothing new and unexplained appears suddenly in a picture. To use it, first say in the text what it is.
  - To make clear how something decides, let it speak: draw a bubble beside it with the whole sentence it is thinking, still using the real terms.
  - A label can be a short phrase, and a small note can be one or two whole sentences. A few more words are fine; making people guess is the problem.
- **When the picture is done, read each piece of text in it aloud by itself**: would someone who has not learned this understand it? If not, change it.
- **Work out the layout**: SVG does not wrap lines by itself. One Chinese character is about as wide as the font size; a Latin letter is about half of it. Text does not cover text, does not cover lines and does not leave the frame, and a box is wider than the text inside it. No font size below 13.
- **Clear in both dark and light**: use the colour variables the tool provides, and do not hard-code black and white.

## Paging through step by step: draw while explaining

When a picture holds many things, the learner does not know where to look first. If they read a paragraph and then look for the same thing in the picture, they have to understand it twice. So for anything with an order, or when more than three or four things go into the picture, do as a teacher does at a whiteboard, drawing while explaining: each page brings one change, and the sentence that explains it is written in the picture, next to that change, and appears with it.

**One page is one change**

- One page is "what happened", sayable in one sentence: one action, one result. If it needs "then", "at the same time" or "also" to say, it is two changes and takes two pages.
- The few things that serve this change appear together: the arrow, the number it carries, the cell that is overwritten, the new result. And do not give a single box or a single arrow a page to itself.
- Go slowly through what is new and quickly through what is familiar: something seen for the first time gets one page per change; the same routine that was walked through once before takes one page, with a note beside it saying "the same rule as ...".
- 3 to 7 pages. More means too much is being taught this time: teach fewer things, and do not squeeze several changes into one page.

**The words are in the picture, next to the change**

- One or two sentences per page, to the right of or below what is new on that page. No separate explanation above the picture.
- The words of pages already passed fade, so the eye rests only on this page's new words. On the last page, the words in the picture, read from top to bottom, are the whole explanation.
- Each thing is said once. The small text on an arrow or a box gives only the action or the name; the words beside it say what it is, why, and what it is called. The body text does not repeat the words in the picture either.
- A real term is in bold on the page where it is first explained.

**How to explain**

- Go from the familiar to the new: first say what it has in common with something earlier, then what is new about it.
- Say what it is and when it happens, not only "no". Do not write "these lines are not run for now"; write "it is carried out only when it is called".
- Use only words that have been explained: a word is used from the page where it is explained, not before.
- The rule can come last: go through page by page first, and after one pass, gather it into one sentence.

**How to build it**

- Draw one picture only, the complete one of the last page. Mark each thing in it with the page from which it appears, and when paging, show everything up to the current page. This keeps the picture steady, with nothing jumping about.
- The drawing goes on the left and the words on the right or below. Leave room for the words from the start.
- Give what is new on a page a ring in the accent colour that appears on that page only; on the next page the ring is gone.
- What comes first goes on the left or at the top, so that the eye moves right and down while paging. Do not write numbers such as "step 1"; paging is itself the order.
- Give two buttons, "Back" and "Next", and show which page this is and how many there are. The left and right arrow keys page too. It opens on page 1 and does not play by itself: the learner sets the pace.

## Interactive widgets

Use one only when the rule shows itself by the learner moving something themselves: one quantity changes, and the result changes with it.

- A widget lets them move only one or two things (one slider, a few options), and the result changes in the picture at once. With many controls they do not know which to move.
- Name a control with the real term, with one plain-language sentence beside it, and show its current value.
- The starting state must already look right and make the point. Mark one or two positions worth trying ("drag it to 0 and look", "try k=1").
- Keep a fixed reference in the picture at the same time (the original distribution, the baseline), so they can see how much has changed.
- Use small, concrete numbers: a vocabulary of 5 words, 3 classes. They trust what they can check by hand.
- In the body text, say in one sentence what to try and what pattern they will see. Leave the rule itself for them to see, and state it in the sentence after.
