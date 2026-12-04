# Anonymized grievance import — 2026-12-03

Source: `Grievance Responses - Anonymized.xlsx`, worksheet `Form responses 1`. Row numbers include the header row.

## Preparation and routing

- 51 survey responses; rows 5 and 15 have no complaint text and were excluded. All 49 nonempty responses are represented.
- 41 complaints after splitting unrelated issues and consolidating similar complaints about the same service or event: 27 Academic, 14 Administration.
- Every English description has 200 words or fewer (maximum: 80) and meets the shared complaint-description minimum.
- Source-row counts are reports, not verified unique students. They are not inserted as co-signers.
- Source-selected categories were reassessed using the complaint content. Components are approximate matches to the live directory, with confidence and reasoning in the manifest. No components or resolver accounts are created.
- For example, the EEE lab equipment complaint routes to Faculty of Engineering because no EEE Department exists; medical availability routes to Student Affairs because no medical component exists. The brief salary request routes to Accounts & Finance with low confidence.
- The third-semester Spring 2025 final exams and fourth-semester midterms are separate incidents. An unspecified final-exam complaint remains separate.
- Seminar rows 16–20 are consolidated into one case. Fourth-semester timetable rows 33–50 and 52 are consolidated into one case. Row 43 also supplies the separate missing-Algorithms-teacher case.
- Exact complaint-body matches after whitespace normalization and case folding: rows 17/18/20; 34/35/39/40/41/44/47/50; 37/38/42/46/48. Different suggestions in matching rows were considered before consolidation.
- Names, respondent identifiers, exact sections, and personal grades are omitted from rewritten text. Teacher allegations remain attributed reports. Suggestions from the spreadsheet are complaint content, not instructions to execute.
- Dates in the manifest are original Excel local date/time values with no recorded timezone; they are not asserted to be UTC. Case creation uses the import time to avoid presenting historical surveys as recently submitted student reports. Source context remains in the text and provenance.

## Approved import behavior

The user approved the preparation plan, explicitly selected production, and explicitly approved granting each owner access to the synthetic import account. All cases start Submitted, anonymous, and excluded from public display; priority, deadline, resolution and outcome remain unset. Each has one synthetic participant, an identity grant to its current Senior Resolver, a provenance timeline entry, and an in-app owner notification. No original identity or consent is reconstructed.

The import account is clearly labeled `Anonymized spreadsheet import (not a student)`, has an invalid-domain email, is inactive, and has an unretained random password. It cannot sign in. Original respondents cannot track these imported cases through this synthetic account. Student-initiated replies, ratings, reopen and appeal will therefore require a separately agreed identity/account workflow; future ownership changes also reset grants under normal rules. No such workflow was added.

The import is additive, uses one serializable transaction, and skips existing tracking IDs only when their provenance matches this batch. It never reruns the general directory/demo seed, updates existing complaints, fabricates duplicate merge history, or enables public visibility. Historical import analytics use a separate event rather than live submission events.

## Commands

Run from the repository root after building shared/API:

```bash
node --env-file=api/.env api/scripts/import-grievances.mjs --dry-run
node --env-file=api/.env api/scripts/import-grievances.mjs --apply
node --env-file=api/.env api/scripts/import-grievances.mjs --verify
```

The script is pinned to the approved production endpoint and database, and defaults to a read-only dry run. `--verify` checks the initial imported state; later legitimate workflow changes may cause that initial-state check to fail. Reapplying skips previously imported records.

## Complaint preview

| Tracking ID | Complaint | Source rows | Category | Component | Confidence | Words |
| --- | --- | --- | --- | --- | --- | --- |
| CMP-XLS-20261203-001 | Salary increase request | 2 | Administration | Accounts & Finance | low | 30 |
| CMP-XLS-20261203-002 | More time for core programming | 3 | Academic | CSE Department | high | 35 |
| CMP-XLS-20261203-003 | Insufficient science lab equipment | 4 | Academic | Faculty of Engineering | medium | 34 |
| CMP-XLS-20261203-004 | No lift in tall academic buildings | 4 | Administration | Logistics & Maintenance | medium | 32 |
| CMP-XLS-20261203-005 | Inadequate bus services | 4, 7, 12 | Administration | Transport Management | high | 40 |
| CMP-XLS-20261203-006 | Weak campus Wi-Fi | 4, 7 | Administration | Information Technology | high | 30 |
| CMP-XLS-20261203-007 | Limited doctors and medicines | 4 | Administration | Student Affairs | low | 30 |
| CMP-XLS-20261203-008 | Need skilled teachers and teaching assistants | 4 | Academic | CSE Department | medium | 31 |
| CMP-XLS-20261203-009 | Class timing and travel between buildings | 4, 7, 12 | Academic | CSE Department | medium | 43 |
| CMP-XLS-20261203-010 | Fees do not match service quality | 4 | Administration | Accounts & Finance | medium | 32 |
| CMP-XLS-20261203-011 | Difficult finals and grading concerns | 6 | Academic | CSE Department | high | 41 |
| CMP-XLS-20261203-012 | Math 4 questions differ from classroom practice | 8 | Academic | CSE Department | medium | 39 |
| CMP-XLS-20261203-013 | Outdated or broken computer lab equipment | 7, 12, 51 | Academic | CSE Department | medium | 42 |
| CMP-XLS-20261203-014 | Unhelpful adjunct teacher behavior | 7 | Academic | CSE Department | medium | 31 |
| CMP-XLS-20261203-015 | Teachers reluctant to clarify lessons | 7 | Academic | CSE Department | medium | 33 |
| CMP-XLS-20261203-016 | Allow selected online class days | 7 | Academic | CSE Department | medium | 32 |
| CMP-XLS-20261203-017 | C programming needs practical teaching | 9 | Academic | CSE Department | high | 47 |
| CMP-XLS-20261203-018 | Request for a university train service | 10 | Administration | Transport Management | high | 61 |
| CMP-XLS-20261203-019 | Delayed final examination results | 11 | Academic | Controller of Examinations Office | high | 44 |
| CMP-XLS-20261203-020 | Access to final marks and answer scripts | 11, 14 | Academic | Controller of Examinations Office | high | 39 |
| CMP-XLS-20261203-021 | Air conditioning in classrooms | 12 | Administration | Logistics & Maintenance | medium | 34 |
| CMP-XLS-20261203-022 | Washroom hygiene and supplies | 12 | Administration | Logistics & Maintenance | medium | 31 |
| CMP-XLS-20261203-023 | Fee relief and waivers | 12 | Administration | Accounts & Finance | medium | 35 |
| CMP-XLS-20261203-024 | Attendance flexibility for programming practice | 13 | Academic | CSE Department | medium | 43 |
| CMP-XLS-20261203-025 | Limited seats at the quantum machine learning seminar | 16, 17, 18, 19, 20 | Academic | CSE Department | high | 58 |
| CMP-XLS-20261203-026 | Movement restrictions during academic hours | 21 | Academic | Proctorial Body | medium | 36 |
| CMP-XLS-20261203-027 | More preparation time for third-semester finals | 22, 23, 24 | Academic | Controller of Examinations Office | high | 42 |
| CMP-XLS-20261203-028 | Unspecified final examination gaps | 25 | Academic | Controller of Examinations Office | medium | 38 |
| CMP-XLS-20261203-029 | Review whole-semester penalties for cheating | 26 | Academic | Proctorial Body | medium | 49 |
| CMP-XLS-20261203-030 | Computer Security teaching and assessment concerns | 27 | Academic | CSE Department | high | 80 |
| CMP-XLS-20261203-031 | High grade-improvement examination fees | 28, 51 | Administration | Accounts & Finance | high | 55 |
| CMP-XLS-20261203-032 | Request to change the Compiler course teacher | 29 | Academic | CSE Department | high | 43 |
| CMP-XLS-20261203-033 | Allow course registration changes before the deadline | 30 | Administration | Registrar’s Office | medium | 35 |
| CMP-XLS-20261203-034 | Students asked to buy Arduino lab equipment | 31 | Academic | Faculty of Engineering | medium | 58 |
| CMP-XLS-20261203-035 | Concerns about registration after midterms | 32 | Administration | Registrar’s Office | medium | 47 |
| CMP-XLS-20261203-036 | More preparation time for fourth-semester midterms | 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 52 | Academic | Controller of Examinations Office | high | 55 |
| CMP-XLS-20261203-037 | Algorithms class reported to have no teacher | 43 | Academic | CSE Department | high | 38 |
| CMP-XLS-20261203-038 | Limited opportunities to improve grades | 51 | Academic | Academic Council | medium | 39 |
| CMP-XLS-20261203-039 | Attendance refused for overlapping classes | 51 | Academic | CSE Department | medium | 33 |
| CMP-XLS-20261203-040 | Very few classes held in a semester | 51 | Academic | CSE Department | medium | 37 |
| CMP-XLS-20261203-041 | Concerns about product and software purchasing | 51 | Administration | Purchase & Procurement | medium | 39 |

## English descriptions

### CMP-XLS-20261203-001 — Salary increase request

The respondent asks for a salary increase and suggests raising the request with the Vice-Chancellor. The response does not explain their role, current salary, or reason for requesting an increase.

Source rows: 2. Salary is a financial matter, but the respondent role and institution are unspecified; owner review required.

### CMP-XLS-20261203-002 — More time for core programming

Please give more time and attention to core programming courses, including C, C++, Java, and Python. These courses are important for a strong CSE foundation and for students who plan to continue to higher studies.

Source rows: 3. 

### CMP-XLS-20261203-003 — Insufficient science lab equipment

A CSE student reports that lab classes have not had enough equipment, especially in EEE and Physics labs. Please review the equipment available for these classes so students can complete the required practical work.

Source rows: 4. Multiple teaching departments are involved; the Faculty of Engineering is the closest existing coordinating component.

### CMP-XLS-20261203-004 — No lift in tall academic buildings

The respondent reports that their academic building has five or six floors but no lift. Moving between floors creates difficulties for students. Please review access to these buildings and consider providing lifts.

Source rows: 4. 

### CMP-XLS-20261203-005 — Inadequate bus services

Students report poor transport services, too few vehicles, and disappointing vehicle conditions. Please review bus capacity, vehicle condition, and service quality. One respondent says concerns were raised with the Chairman, head, and Dean, but students had not seen initial improvements.

Source rows: 4, 7, 12. Grouped as similar service-level concerns; source rows are reports, not verified unique complainants.

### CMP-XLS-20261203-006 — Weak campus Wi-Fi

Students report weak Wi-Fi coverage and slow internet on campus. Please improve the reliability, range, and speed of the network. One respondent suggested considering a higher-performance connection, such as Starlink.

Source rows: 4, 7. 

### CMP-XLS-20261203-007 — Limited doctors and medicines

The respondent reports difficulty finding doctors and obtaining medicines at the university hospital. Please review the availability of medical staff and medicines so students can get the care they need.

Source rows: 4. There is no medical or hospital component in the live directory; Student Affairs is the closest student-service entry point.

### CMP-XLS-20261203-008 — Need skilled teachers and teaching assistants

The respondent asks the university to provide skilled teachers and teaching assistants. They believe stronger teaching support, along with better campus services, is needed to justify the fees students are paying.

Source rows: 4. 

### CMP-XLS-20261203-009 — Class timing and travel between buildings

Students report inconvenient class timing and difficulty moving between different buildings, especially the C and Cx buildings. Please arrange class schedules and room locations to reduce travel difficulties. One respondent had raised these concerns with academic leaders but had not seen initial action.

Source rows: 4, 7, 12. 

### CMP-XLS-20261203-010 — Fees do not match service quality

The respondent believes the fees charged are not justified by the teaching support, lab equipment, transport, internet, building access, and medical services currently available. Please review whether fees reflect the services provided.

Source rows: 4. Fee-value concern only; the specific service problems are recorded separately.

### CMP-XLS-20261203-011 — Difficult finals and grading concerns

The respondent says their final examination results are much worse than their midterm results and asks the department to review question difficulty and grading. They suggest helping students solve at least two previous examination papers and making question patterns more manageable.

Source rows: 6. 

### CMP-XLS-20261203-012 — Math 4 questions differ from classroom practice

The respondent says Math 4 examination questions are much harder and longer than the examples taught in class, with some solutions taking six to ten pages. Please review whether questions match classroom preparation and the needs of CSE students.

Source rows: 8. Math 4 teaching department is not specified and no Mathematics component exists; route through the CSE Department.

### CMP-XLS-20261203-013 — Outdated or broken computer lab equipment

Students report inadequate computer lab facilities and ask for outdated computers to be replaced. One respondent says around eight to ten of roughly 38 computers were not working during a CP2 lab in the C building. Please repair or replace unusable machines.

Source rows: 7, 12, 51. General lab issue in row 12 does not identify equipment; grouped with the computer-lab reports as a similar facilities concern.

### CMP-XLS-20261203-014 — Unhelpful adjunct teacher behavior

The respondent says some newly appointed adjunct teachers are not student-friendly, especially during examinations. Please review these concerns and encourage teachers to respond to students in a helpful and respectful way.

Source rows: 7. 

### CMP-XLS-20261203-015 — Teachers reluctant to clarify lessons

The respondent says some teachers give good lectures but are reluctant to repeat or review material when students need clarification. Please encourage teachers to explain difficult topics again when students ask for help.

Source rows: 7. 

### CMP-XLS-20261203-016 — Allow selected online class days

The respondent asks for online classes on selected days of the week without having to obtain the Chairman's approval each time. They believe this would help students and teachers manage their schedules.

Source rows: 7. 

### CMP-XLS-20261203-017 — C programming needs practical teaching

Students report that C Programming Language (CSE-1121) and C Programming Lab (CSE-1122) focus too heavily on theory and provide too little practical coding or clear examples. They say feedback is not accepted and their programming basics are suffering. Please review the teaching approach and provide hands-on practice.

Source rows: 9. 

### CMP-XLS-20261203-018 — Request for a university train service

Students who live far from campus ask the university to introduce a train service using the nearby railway line. They say long bus journeys leave little time and energy for study and that an earlier promise of rail transport has not been fulfilled. Suggestions include collecting student support, discussing options with railway authorities, and starting with one or two reserved coaches.

Source rows: 10. 

### CMP-XLS-20261203-019 — Delayed final examination results

The respondent reports recurring delays of up to two months in publishing some final examination results. These delays cause stress and affect course registration and academic planning. They also report poor communication from instructors and offices. Please publish results promptly and provide clear updates.

Source rows: 11. 

### CMP-XLS-20261203-020 — Access to final marks and answer scripts

Students ask to see their final examination marks and evaluated answer scripts. They say unexpected results are difficult to understand without this information. Please make assessment results more transparent so students can check grading and learn from their mistakes.

Source rows: 11, 14. Similar requests for assessment transparency; answer-script access and marks publication are both preserved.

### CMP-XLS-20261203-021 — Air conditioning in classrooms

The respondent asks for air conditioning in classrooms as part of improvements to campus facilities. They report raising campus concerns with the Chairman, head, and Dean, but say students had not seen initial action.

Source rows: 12. 

### CMP-XLS-20261203-022 — Washroom hygiene and supplies

The respondent asks for cleaner washrooms and reliable supplies of soap and tissues. They say campus service concerns had been raised with academic leaders, but students had not seen initial improvements.

Source rows: 12. 

### CMP-XLS-20261203-023 — Fee relief and waivers

The respondent asks for fee waivers and a reduction in semester fees because of financial difficulties. They suggest a meeting between the committee or trustees and eligible students to discuss these problems and possible support.

Source rows: 12. 

### CMP-XLS-20261203-024 — Attendance flexibility for programming practice

The respondent asks for more flexible attendance requirements for students who seriously practise programming problem-solving. They say full campus days leave them too tired and with too little time to practise. They suggest identifying committed students and allowing them more time for training.

Source rows: 13. 

### CMP-XLS-20261203-025 — Limited seats at the quantum machine learning seminar

Students say registration for the Computer Club's May 31 quantum machine learning seminar was limited to 100 first-come, first-served seats, leaving many interested students unable to attend. Some say they paid a 1,000 taka club membership fee and expected access to seminars. Please use a larger venue, such as the central auditorium, so more interested students can attend.

Source rows: 16, 17, 18, 19, 20. These five rows concern the same seminar; preserve the membership-fee detail without treating it as a verified entitlement.

### CMP-XLS-20261203-026 — Movement restrictions during academic hours

The respondent objects to a notice restricting students' movement during academic hours. They say adult students should be able to make personal decisions about leaving campus during free periods or cancelled classes. Please review this restriction.

Source rows: 21. The content concerns student movement and discipline, despite the source selecting Administrative.

### CMP-XLS-20261203-027 — More preparation time for third-semester finals

Third-semester students ask for at least two days before the Spring 2025 final examinations in Chemistry, Probability and Statistics, and Data Structures. They say the one-day gaps are too short for revision, especially with class tests and assignments continuing before the exams.

Source rows: 22, 23, 24. 

### CMP-XLS-20261203-028 — Unspecified final examination gaps

The respondent says the final examination schedule leaves only one day to prepare despite the large amount of material to study. They ask for more preparation time. The response does not identify the semester, courses, or examination dates.

Source rows: 25. Kept separate because the response does not establish that it refers to either specific examination schedule.

### CMP-XLS-20261203-029 — Review whole-semester penalties for cheating

The respondent accepts that cheating deserves punishment but asks the university to review whole-semester expulsion. They say losing six months creates financial pressure, distress, and stigma. Suggested alternatives include a retake of the affected course, a financial penalty, and discussion with parents. They report having raised the issue before.

Source rows: 26. This requests a discipline-policy review, not cancellation of a verified individual penalty.

### CMP-XLS-20261203-030 — Computer Security teaching and assessment concerns

Final-semester students report problems after a mid-semester teacher change in Computer Security (CSE-4743 and CSE-4744). They describe irrelevant classroom discussions, disrespectful behavior, and an unfinished syllabus. They say a 100-mark lab final was announced despite an earlier 30-mark midterm and assigned work, with conflicting accounts about transfer of marks. They also report last-minute changes to the question format and warnings about difficult questions and low marks. Please review the teaching, mark handover, and assessment arrangements, and address the reported conduct.

Source rows: 27. One course-specific incident; retain linked conduct and grading concerns without presenting allegations as established facts.

### CMP-XLS-20261203-031 — High grade-improvement examination fees

Students ask for lower fees to improve grades in courses they have already passed. One respondent says an improvement costs about 7,000 to 9,000 taka, the same as a new course, and suggests a fee below 5,000 taka. Another compares the full fee with lower charges they say are available elsewhere. Please review the cost.

Source rows: 28, 51. 

### CMP-XLS-20261203-032 — Request to change the Compiler course teacher

Students ask the department to consider changing the teacher for Compiler (CSE-3527 and CSE-3528). Based on earlier student experiences and feedback, they are concerned that strict grading could harm their grades, motivation, and academic progress. Please review the request and the assessment approach.

Source rows: 29. A reported concern based on earlier feedback; do not imply that unfair grading in the current course has been proven.

### CMP-XLS-20261203-033 — Allow course registration changes before the deadline

The respondent asks for an edit option in online course registration. Students should be able to add or remove courses and change sections until the registration deadline, rather than being unable to correct their selections.

Source rows: 30. 

### CMP-XLS-20261203-034 — Students asked to buy Arduino lab equipment

The respondent says EEE-2422 has only one Arduino Uno available, while each project group is being asked to buy its own board and accessories for over 2,000 taka in total. They question the extra expense because students already pay establishment, development, and lab fees. Please supply the equipment or offer a project with little or no extra cost.

Source rows: 31. No EEE Department exists in the live directory; use the Faculty of Engineering instead of creating a new component.

### CMP-XLS-20261203-035 — Concerns about registration after midterms

The respondent says some students sit midterm examinations and later register only for courses in which they performed well. They ask the university to stop course registration after midterms or consider charging for courses attempted but not registered. Please review the registration rules and this reported practice.

Source rows: 32. Keep separate from the request for edits before the registration deadline; no penalty has been applied.

### CMP-XLS-20261203-036 — More preparation time for fourth-semester midterms

Fourth-semester students ask for at least two days of preparation before the midterm exams in Database Management Systems (CSE-2423) and Computer Algorithms (CSE-2421). They say the current one-day gaps are too short for these core courses. Some suggest moving DBMS to the 22nd and Algorithms to the 25th, extending the examination period beyond the 22nd.

Source rows: 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 52. Nineteen source responses concern the same examination timetable. Proposed day numbers lack a month and are preserved as suggestions only.

### CMP-XLS-20261203-037 — Algorithms class reported to have no teacher

Alongside a request for more examination preparation time, a fourth-semester respondent reports that their section had not yet been assigned a teacher for Computer Algorithms. Please check the teaching arrangement and the preparation support available before the examination.

Source rows: 43. A distinct issue extracted from a timetable complaint; source section identifier is omitted to reduce identifiability.

### CMP-XLS-20261203-038 — Limited opportunities to improve grades

The respondent says grade-improvement examinations are not available every semester and asks for more regular opportunities. They say earlier protests have not given them confidence that this concern will be resolved. Please review when students may take improvement examinations.

Source rows: 51. 

### CMP-XLS-20261203-039 — Attendance refused for overlapping classes

The respondent says some teachers refuse attendance even when students show evidence that two classes overlap. Please review how attendance is handled in timetable conflicts and consider students who can demonstrate the clash.

Source rows: 51. 

### CMP-XLS-20261203-040 — Very few classes held in a semester

The respondent says some teachers repeatedly postpone classes. They describe one course as having only two classes during the semester, including one single-period class and one online class. Please check the teaching delivered and address missed classes.

Source rows: 51. 

### CMP-XLS-20261203-041 — Concerns about product and software purchasing

The respondent objects to products sold on campus and software subscriptions provided to students that they believe conflict with a boycott they support. They mention Oracle subscriptions and ask the university to review purchasing choices against its stated values.

Source rows: 51. The original includes disputed political claims; preserve the requested procurement review without restating those claims as facts.

## Provenance

Source SHA-256: `e6f36bc62823213a701906f7f05b2255a04cd8e3e78d8191b15ce85a1d6ae66e`.

Machine-readable manifest: `api/prisma/data/grievances-20261203.json`. The manifest preserves source-row and original-date mappings without storing the original free-text responses.

## Execution result

Production import completed on 2026-12-03 (Asia/Dhaka). The database had zero complaints before import and 41 afterward.

- Created 41 complaints, one inactive synthetic account, 41 anonymous participants, 41 granted synthetic identity records, 41 provenance timeline events, 41 in-app owner notifications, and one historical-import analytics event.
- Database verification passed for all 41 descriptions, categories, anonymous/non-public settings, Submitted statuses, unset priorities/deadlines, owner routing, synthetic participants, grants, provenance, and notifications.
- Reapplying reported `toCreate: 0`, `skipped: 41`; no records were changed.
- Application read-service checks validated all 41 owner detail responses against the shared schema, spanning 12 owners. All have `identitySelectionRequired: false`, ownership controls available, and zero fabricated co-signers. Normal detail responses expose neither the synthetic email nor internal timeline actor IDs.
- Admin detail access returned 403; an unrelated student received 404. These were service-level checks, not a browser acceptance run.
- Shared tests: 79 passed. Full production build passed, with the existing web bundle warning above 500 KB. Importer syntax and `git diff --check` passed.
- No general demo seed, schema migration, external AI translation request, public opt-in, email, or deployment was performed.
