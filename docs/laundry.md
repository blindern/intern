# Laundry booking

Plan for booking both laundry rooms, on the website and in the
[mobile app](https://github.com/blindern/app), with the same bookings.
Started as [drift#6](https://github.com/blindern/drift/issues/6).

## Decided

- No "Jeg er her". A booked machine counts as in use.
- Dryers are not booked, and who booked first doesn't matter.
- Names are kept for a couple of days after the wash, for questions and
  troubleshooting. After that only statistics are left, without any reference
  to users: when, how many machines, and whether it was one or more people.
- Machines are numbered, and you book specific ones, as on the paper list
  (hours down, machine 1 to 5 across).
- The group `vaskeriadmin` does maintenance, with `kollegiet`, `admin`, `ansatt` and some
  dedicated people in it. It can mark machines as out of order, and add and
  remove other people's bookings. We trust each other, so few limits, but
  changes are logged and kept as long as the names.

## Follow-ups

- Kollegiet must change
  [the house rules](https://foreningenbs.no/confluence/spaces/statutter/pages/61833907/55.+Instruks+for+vaskeriet)
  before the paper lists go away. They require a binder to sign up in, and say
  that the clock on the laundry room wall decides.
- Pick the start date after that.
- Put numbers on the machines, if they don't have them.
- Look into whether the machines can tell when they have been in use.
