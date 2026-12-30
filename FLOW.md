# Chihuahua (Prize Form Manager) flow of app usage

<!-- The example emails below are plain text, not links. -->
<!-- markdownlint-disable MD034 -->

This document lays out the main flow of the app and what it needs to do.

The server only manages organizer-side processes during events, namely emails, prizes,
invitations, and access. No winner answers or documents are handled by the server and all answers
stay on the recipient's device.

This app requires JavaScript.

## 0. (deployment) Configure current event

At deployment, configure the event name (e.g. `"ScottyLabs TartanHacks 2027"`) and the organizer password.

## 0.5. Organizers sign in

Organizers sign in at `/admin/login` with the shared organizer password before managing prizes,
winners, or invitations.

## 1. Organizers configure prizes

Organizers add prizes manually or by uploading a sheet in `.csv` form. Each prize has a name and a
monetary value in US dollars.

Uploading a spreadsheet will not override any existing prizes. No two prizes can share a name.

Prizes can be removed by deleting them. Organizers will be prompted before deleting any prize. Any affected recipients will be displayed.

Edits to prize amounts can be made from that prize's winner view.

### Prize spreadsheet format

Prize details can be uploaded in bulk using a `.csv` of the form

| Prize name           | Prize amount |
| -------------------- | ------------ |
| Awesome prize        | 1000.00      |
| Awesomer prize       | 5000         |
| Oddly specific prize | 460.29       |

All units are assumed to be USD. `1000.00` is $1000 US dollars.

## 2. Organizers add winner details

Organizers either set winners manually or by uploading a sheet in `.csv` form.

### Selecting Manually

Select any prize to open its list of winners. Add all recipients' emails. All info is
automatically saved upon exiting winner view.

Winner email information can be edited, but this will not delete sent emails.

### Spreadsheet format

There are two supported formats when uploading a sheet.

#### Emails and Prizes

One `.csv` will be uploaded in the format.

| Recipient email                                               | Prize name              |
| ------------------------------------------------------------- | ----------------------- |
| khaled@djkhaled.com                                           | Grammy                  |
| "fhcc@phys.cam.ac.uk, jdw@phys.cam.ac.uk, mauricew@kings.edu" | Nobel Prize In Medicine |
| albert.einstein@ipi.ch                                        | Nobel Prize In Physics  |
| khaled@djkhaled.com                                           | "Another one"           |

Attempting to upload any unconfigured prizes will result in an error in the following format.

| Unknown Prize Name     | Affected emails                          |
| ---------------------- | ---------------------------------------- |
| 2nd Place Jacket       | cdimarco@masters.com                     |
| Zeroeth place          | dolivaw@robts.com, greventlov@robots.com |
| Posthumous Nobel Prize | rosalindf@kings.edu                      |
| Fsirt place            | bob@hotmail.com, joe@yahoo.com           |

Prizes that do match should succeed.
If a duplicate is uploaded
(e.g. `twoods@masters.com` already won the Green Jacket prize, but is uploaded again as an entry),
it will only be reported as a count of ignored duplicates and will not error.

#### Emails, Teams, and Prizes

Alternatively, two spreadsheets can be uploaded.

One maps emails to teams.

| Team name      | Member emails                 |
| -------------- | ----------------------------- |
| RedBull Racing | "pierre@rbr.com, max@rbr.com" |
| Owl City       | adam.young@gmail.com          |
| RedBull Racing | alex@rbr.com                  |

And the other maps teams to prizes. Teams can win multiple prizes and prizes can be assigned to multiple teams.

| Team name      | Prize name                 |
| -------------- | -------------------------- |
| RedBull Racing | Drivers' Championship      |
| Owl City       | Platinum                   |
| RedBull Racing | Constructors' Championship |

If a team is mapped to a prize but that team does not exist,
a warning is given for that specific one, and other correct uploaded rows should succeed.
It is acceptable to have teams listed that do not win anything.
If an email has already been mapped to a prize, it is reported as a duplicate, but accepted, just
like previously.

Prize names that cannot be mapped are reported the same way as in
the [other format](#emails-and-prizes).

In lieu of prize names, a prize's ID can be substituted.

## 3. Organizers choose to send emails

Organizers will be prompted to send emails when selecting "Send All" at the bottom of the event's prize table.

This will send an individualized email to every recipient who won a prize
with a personalized link (`/form#invite=...`) and a code usable on the main page to enter
their details.

Organizers can also individually select people to send emails to by selecting a prize and selecting "Send Email" next to a winner's email. Organizers can see a timestamp next to each winner showing when an email was last sent to them or if an error has occurred in sending. Organizers can also suspend a recipient, revoking all current invitations and sessions provided to them (such as in the case of prize revocation).

Recipients do not create server accounts.

## 4. Winners fill out details

The link in their email takes them to a form specifically for them.
Once authenticated, they will be able to enter their details.

A new draft requires a password used only to protect the local answers. This password is separate from the invitation code and is never sent to the server.

The form has multiple steps and a progress indicator, branching based on previous answers. Sensitive inputs, such as SSNs, are masked on screen. Legal names, addresses, and phone numbers also stay local and are used to fill downloaded documents, including any payment-request form.

Changes are automatically saved in encrypted browser storage, with visible save status. Returning to the same browser detects the existing draft and prompts for its password.

Recipients can also download an encrypted backup and import it in another browser or device. Importing a backup reads it locally; it does not upload it to the server.

Recipients can lock their draft or delete its saved browser copy. If they forget the password, the app cannot recover their answers; they must start over. Clearing browser storage loses the draft unless an encrypted backup exists. An invitation resend does not recover a draft password.

## 4.5. Question Flow

Winners will be directed to a page with several questions. After completing all required fields on a page, they can move onto the next page. Upcoming pages may differ based on inputs on the previous page.

### Page 1

- First name
- Last name
- Initials
- Middle name, if it appears on legal documents
- Date of birth
- Andrew ID, only if a CMU student
- Email
- US address
  - Address line 1
  - Address line 2
  - City
  - State
  - ZIP code
- Mailing address, if different from the US address
  - Address line 1
  - Address line 2
  - City
  - State
  - ZIP code
  - Country
- Phone number
- Have you been employed by CMU within the last six months (e.g., as a TA)? Yes/No
  - If no, are you currently employed? Yes/No
    - If yes, who is your employer?
- Are you a US citizen or permanent resident? Yes/No
  - If yes, what is your Social Security number?

### Page 2

Shown only to recipients who are not US citizens or permanent residents and have not been employed by CMU within the last six months.

- Country of citizenship
- Permanent residence address
  - Street address
  - City or town
  - State or province, if applicable
  - Postal code, if applicable
  - Country
- Tax numbers, as a checkbox for each; checking one asks for the number:
  - Do you have a Social Security number (SSN)?
  - Do you have an individual taxpayer identification number (ITIN)?
  - Do you have a foreign tax identification number (FTIN)?
  - Recipients must check at least one to continue. Numbers they do not have are left off the documents.
- Passport issuing country
- Passport number
- Passport expiration date
- Visa number
- Has your tax residency ended? If yes, when?
- Purpose of visit, chosen from the list on CMU's Foreign National Information form
- Immigration status, chosen from the same form's list
  - If "Other", what is your immigration status?
- Immigration status start date
- Date of entry to the US
- Immigration status end date
- Is your employer owned or controlled by an entity of a foreign government? Yes/No
- Are you or any members of your family officials of a foreign government? Yes/No
  - If yes to either, describe the connection
  - Both questions link to [CMU's FCPA guidance](https://www.cmu.edu/ogc/Guidance/fcpa/fcpaguide.html)

### Page 3

- Signature (drawn, with the option to type it instead)
- Date

### Review

- Every answer the recipient gave, grouped by page, listing only the questions they were shown
- Tax numbers show only their last four digits until the recipient chooses to see them
- Each page has an Edit button; after editing, the recipient returns to the review, passing first through any page their changes added

## 5. Winners download and submit their documents

The app checks that the recipient still has access, refreshes their prize details, and downloads the PDF templates. It fills the applicable documents in the browser and downloads a ZIP to the recipient's computer. Answers and completed PDFs never go to this app's server.

Recipients then email their ZIP to the relevant organizer to begin the submission process.

Organizers first ensure that the forms are correct, belong to the intended recipient, and have the correct prize amounts.

If corrections are needed, organizers reply to the recipient with the changes needed.

Generated documents, including any organizer signature already present in a template, do not replace that review.

## 6. Winners return for corrections

Recipients can unlock and edit their locally saved draft or imported backup, including after server access is revoked. Generating another set of PDFs requires an internet connection and active authorization. Recipients submit corrected documents via email.

## 7. Organizers submit winner documents

Once approved, organizers manually add documents to the winner's folder.
