# Spec Examples: Good vs. Bad

These examples use the "Email Notifications" feature to illustrate the difference.

---

## ❌ Bad Spec — Score: 32/100

```markdown
# Spec: Notifications

## What we are going to do
Implement email notifications for users when something important happens.

## Requirements
- The system must send emails
- The emails must be beautiful
- The user must be able to turn off notifications
- It must be fast

## Technical notes
Use SendGrid or SES. Maybe use an SQS queue.
```

### Why it is bad:

| Problem | Impact |
|---------|---------|
| "when something important happens" — what is important? | The dev will implement what seems right, not what the business wants |
| "emails must be beautiful" — not testable | No acceptance criterion possible |
| "must be fast" — no number | Bug: the email takes 5min, the dev thinks it is ok |
| Non-goals absent | Scope creep: "what about SMS? what about push notifications?" |
| Edge cases absent | What happens if the email bounces? If the user turned it off? |
| Mixes the spec with a technical decision (SendGrid/SES/SQS) | Couples the "what" to the "how" unnecessarily |
| No requirement IDs | Impossible to trace which requirement a PR implemented |

---

## ✅ Good Spec — Score: 87/100

```markdown
# Spec: Email Notifications — Account Activity

**Version:** 1.0 | **Status:** Approved | **Date:** 2025-01-15

## 1. Resumo (Summary)
Send transactional email notifications to users when relevant account events
occur, with granular control of notification preferences.

## 2. Contexto (Context and Motivation)
**Problem:** Users miss important actions (e.g.: new comment, payment processed)
because they only find out when they open the app. Result: late engagement and abandoned tasks.
**Evidence:** 68% of inactive users cited "I did not know something was waiting for me"
in the Dec 2024 churn survey.
**Why now:** Email platform contracted (SendGrid), integration feasible in 1 sprint.

## 3. Goals
- [ ] G-01: Users receive an email in < 2 min after the trigger event
- [ ] G-02: Open rate ≥ 25% (benchmark: 21% in the industry)
- [ ] G-03: 100% of users can turn off notifications in ≤ 3 clicks

## 4. Non-Goals
- NG-01: Push notifications (mobile) — future version
- NG-02: SMS notifications — outside the 2025 roadmap
- NG-03: Marketing emails / newsletter — scope of the Growth team
- NG-04: Support for multiple email addresses per user

## 5. Usuários (Users)
**Primary:** User with an active account, any plan.
**Current journey:** The user needs to open the app to see whether there is anything new.
**Future journey:** The user receives an email with a summary of the event and a direct link to the action.

## 6. Requisitos Funcionais (Functional Requirements)

| ID | Requirement | Priority | Acceptance Criterion |
|----|-----------|-----------|-------------------|
| RF-01 | The system must send an email when a comment is added to an item of the user | Must | Email received in < 2 min in 95% of cases (test with 100 sends) |
| RF-02 | The system must send an email when a payment is processed (success or failure) | Must | Email received in < 2 min; includes amount, date, and status |
| RF-03 | The user must be able to turn off each notification type individually in Settings > Notifications | Must | Toggle persists after logout/login; an email of the disabled type is not sent |
| RF-04 | The system must include an "unsubscribe from all notifications" link in the footer of every email | Must | Link works without login; redirects to a confirmation page |
| RF-05 | The system must group notifications of the same type into a daily digest when there are > 5 events in 1h | Should | The user receives 1 email with the list of the 5+ events, not 5+ separate emails |

### Main Flow (Happy Path, RF-01)
1. User B comments on item X of User A
2. The system detects the `comment.created` event
3. The system checks whether User A has RF-01 enabled (default: enabled)
4. The system sends an email to User A with: name of the commenter, excerpt of the comment (max. 200 chars), direct link to the item
5. Result: User A receives the email in < 2 min

## 7. Non-Functional Requirements
| ID | Requirement | Target |
|----|-----------|--------|
| RNF-01 | Send latency | P95 < 2min after the event |
| RNF-02 | Delivery rate | ≥ 98% (excluding permanent bounces) |
| RNF-03 | Security | Unsubscribe links with a unique signed token |

## 11. Edge Cases

| ID | Scenario | Trigger | Behavior |
|----|---------|---------|---------------|
| EC-01 | Invalid email/permanent bounce | SendGrid returns a hard bounce | Disable sends to that email; notify the user in-app |
| EC-02 | User turned off notifications | `user.notifications.comments = false` | Does not send; does not record an error |
| EC-03 | SendGrid unavailable | Timeout or 5xx error | Retry with backoff: 1min, 5min, 30min. After 3 failures: log and alert the team |
| EC-04 | User deleted the account before the send | User ID not found in the queue | Discard silently; log for audit |
| EC-05 | Same event fires 2x | Duplication bug | Deduplicate by event_id with a TTL of 1h |

## 14. Open Questions
| # | Question | Impact | Deadline |
|---|---------|---------|-------|
| OQ-01 | ⚠️ ABERTO: Daily digest (RF-05) — what is the send time? User's time zone or UTC? | Medium | Jan 20 |
```

### Why it is good:

| Strength | Benefit |
|------------|-----------|
| Each requirement has an ID, a priority, and an acceptance criterion | QA writes tests straight from the table |
| Explicit non-goals (4 items) | The team knows exactly what to refuse |
| Edge cases cover external failures | The dev implements the retry without having to ask |
| Numeric metrics (< 2min, ≥ 25%) | Success is verifiable |
| Open Question flagged with `⚠️ ABERTO:` | Ambiguity visible, not silent |
| Main flow step by step | The LLM implements without assumptions |

---

## 🔶 Average Spec — Score: 63/100

```markdown
# Spec: Login with Google

## Objective
Allow users to log in using their Google account.

## Requirements
- RF-01: Add a "Sign in with Google" button on the login screen
- RF-02: The user must be redirected to Google OAuth
- RF-03: After authentication, create the user's session
- RF-04: If the email already exists in the system, log in to the existing account
- RF-05: If the email does not exist, create a new account automatically

## Out of scope
- Login with Facebook/Apple for now

## Edge Cases
- What if the user cancels the OAuth flow?
- What if Google is down?
```

### What is good:

- Numbered requirements ✅
- Non-goals present ✅
- Edge cases identified (but with no answer) ⚠️

### What is missing (-37 points):

- Edge cases without defined behavior — "what if?" with no answer (-10)
- No acceptance criteria in the requirements (-7)
- Security section absent (OAuth data, tokens) (-8)
- No success metrics (-7)
- RF-03 "create session" — for how long? With which data? (-5)
