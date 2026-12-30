# Roadmap

## Shipped in 1.3

- Practice an interview with the assistant: it asks what this employer would ask, one question at a time, and says what
  the answer still needs. Words for somewhere else (a message to a recruiter, a LinkedIn "About") stand in a box to copy.
- A question that only one online form asks gets an answer in the forms window, from the resume and the post, within the
  length the form allows.
- Asking for a referral, writing back after a no, and the resignation, with the last day counted from the notice period.
- The page is drawn about 30% sooner after each change and is there 0.6 seconds after the app is opened, not 1.1. The app
  is 15 MB smaller: the engine no longer looks through the lists of a whole TeX distribution each time.
- A picture of a job ad can be pasted, and the last day of a walk-in is the last day to apply. Title and employer are
  read right in more posts, measured on 7,900 real ones.
- The assistant is measured on 59 requests instead of 40, [several turns and harder ones among them](assistant-eval.md).

## Shipped in 1.2.1

- The assistant takes a job post, or its link, right in the chat, tailors in a copy so the main resume stays as it is,
  and changes just the line, the letter or the LaTeX it is asked about. It is measured: [how often it gets it
  right](assistant-eval.md).
- How a post wants people to apply is quoted from it (rules about AI, what the letter should say, references, one PDF),
  with one click for what the app can do about it. The email and the chat take a Word file where they ask for Word.
- References on a page of their own, in the design of the resume.
- An application that was sent keeps its job, and files are named after the job they are for.
- Emails and letters claim nothing that isn't there yet, and never name the wrong employer.
- Saving on a full disk, two windows, files moved or damaged while open: nothing typed is lost.

## Shipped in 1.2

- New layout: Write, Design and Review beside a full-size page that follows as you type. The app opens where it was
  left, with the page of the resume already there.
- Bullets that work as a list, drag to reorder, fold, hide, set aside, and one undo for the whole form.
- Templates previewed with your own resume, accent colors, text in three sizes, and page numbers.
- One list of what to fix, each item linked to its field, and some put right in one press.
- Writing help that runs on the Mac itself with Apple Intelligence: improve, shorten or correct a line, no account needed.
- Typos and mistakes shown in their line with the correction, put right in one press.
- Ideas to start from for bullets and skills, by job, with gaps to fill in; and a first summary made from the resume.
- Reuse bullets from your other resumes.
- Hints on the bullet you're writing.
- Applications: a copy per job, status, follow-up reminders with an email ready to send, and what to have ready for an
  interview. A job post can be pasted as text, as a whole page or as its link; the company, the role and the last day
  to apply are read from it, and what closes soon is listed first. The copies have a folder of their own, and a job you
  already applied for is pointed out. Posts that want the resume by email open one, with the PDF. An interview and the
  last day to apply go to the calendar with a reminder, and days are typed as people say them ("12/29", "Friday").
- Job match for every kind of work, not only software, measured against 9,300 real job ads. It reads what
  you did as well as what you name ("Hired 12 people" is recruiting), and points to lines you
  wrote before that show what is missing, and to those worth reading first. "Tailor with AI" asks for a few edits.
- An assistant that edits: a chat beside the page that changes the text, the letter, the design or the LaTeX as asked,
  with one press to undo, instructions for all resumes or for one, and a memory of what you told it.
- Print, find and replace, share, recent files, and a look for updates once a day if you want it.
- Downloaded copies open (they were reported as damaged), and the window works from macOS 13.3 on.
- Cover letters written in a form, saved with the resume and in its design, started from the resume and the job post or
  from one you wrote before. Letter and resume can go out as one PDF.
- A small window over the browser with the PDFs to drag into the upload box, the resume in pieces to copy into online
  application forms, and your own answers to what every form asks.
- A new resume can start from any design, empty, with first steps to follow until there's enough to score.
- Import that reads resumes made elsewhere: any heading style, drawn bullets, side columns, several jobs at one employer.
- Import from scans, photos, older Word files and pasted text too, read on the Mac itself.
- Version history and word-by-word compare.
- Plain text, Markdown, JSON Resume and web page export; JSON Resume import.

## Next

1. **More templates** and "save my LaTeX as a template".

## Release

- Apple Developer ID signing and notarization.
- Intel build (x86_64 Tectonic sidecar, universal binary).
- Replace `sandbox-exec` (deprecated by Apple) with an App Sandbox helper before it is removed.
