# PDF templates

Put the blank PDF forms that winners fill out in this folder, such as the W-9, the W-8BEN, and any
payment-request form. The winner form fills them in the winner's browser and downloads them as a
ZIP (see step 5 of [FLOW.md](../../../FLOW.md)). Winners' answers and the completed PDFs are never
sent to the server.

Templates live with the server, not the website, so that the server can later check that a winner
still has access before sending the files. For now anyone can download them from
`/templates/{id}`, since they are blank forms and winners have no accounts.

## Adding a template

1. Add the PDF to this folder and commit it.
2. List it in `TEMPLATE_FILES` in `apps/server/src/lib/templates.ts`. The server sends only listed
   files. To replace a form with a newer version, such as next fiscal year's payment request,
   change the file name there.
3. Write the code that fills it in `apps/web/src/lib/documents/winnerDocuments.ts`, and say there
   which winners get it. Field names in these PDFs often do not match their labels, so check each
   one by where it sits on the page.
4. Use a fillable PDF, one with form fields, when possible. Fields with clear names, such as
   `first_name`, are easiest to fill in. If the PDF has no fields, each answer has to be placed by
   its position on the page instead.

## Before you commit

- **Check whether the repository is public.** If it is, anyone can download every file here. Blank
  government forms are fine. Do not commit a template that has someone's signature or other
  personal details on it.
- **Get the current version of each form** from whoever processes the prizes, since forms such as
  the W-9 are revised from time to time.
