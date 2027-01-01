# Laundry booking

Both laundry rooms are booked on the website and in the
[mobile app](https://github.com/blindern/app), with the same bookings. Started as
[drift#6](https://github.com/blindern/drift/issues/6).

## How it works

- Machines are numbered, and you book specific ones, as on the paper list
  (hours down, machine 1 to 5 across).
- Up to five machines per person per hour across both rooms, at most a week
  ahead. An hour can be changed until ten past.
- A booked machine counts as in use. You don't check in, and you take over unused
  machines in the laundry room, not online.
- Dryers are not booked. They are yours in the hour after the wash.
- It is open to `beboer`, `vaskeriadmin` and `admin`.
- `vaskeriadmin` marks machines as out of order, and adds, moves and removes the
  bookings of others. It has `kollegiet`, `ansatt` and some dedicated people in it,
  and `admin` can do the same. We trust each other, so there are few limits, but
  everyone can see who changed what.
- Names are shown for two days after the wash. The next time someone looks at the
  bookings, older ones move to `laundry_statistics`, which has a number for each
  person in the hour instead of who it was, and the changes are deleted.
- The app is for residents. Staff without a room here use the website.

## Starting for real

It is only a test until this is done:

1. Kollegiet changes
   [the house rules](https://foreningenbs.no/confluence/spaces/statutter/pages/61833907/55.+Instruks+for+vaskeriet).
   They require a binder to sign up in, and say that the clock on the laundry room
   wall decides.
2. The machines have numbers on them.
3. Pick a start date. People sign up a week ahead, so the paper lists must stop at
   that date, and booking online must open a week before, only for hours from that
   date.
4. Empty the `laundry_` tables except `laundry_faults`, and set `NOTICE` in
   `app/src/features/laundry/rules.ts` to `null`. The website and the apps both show
   it.
5. Hang up a QR code in each room, to `/intern/vaskeri?rom=vestfloy` and
   `/intern/vaskeri?rom=nordfloy`.

## Later

- A page with statistics.
- Look into whether the machines can tell when they have been in use.
