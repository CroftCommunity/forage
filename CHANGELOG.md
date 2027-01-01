# Changelog — Forage

What changed for a reader of `forage.fyi`. A merge to `main` is published once its checks pass, so landing
*is* releasing: there is no unreleased window, and sections are months, each entry dated
by its landing. Per `CroftC/.claude/CHANGELOGS.md`, the branch that changes something a
reader runs adds its entry here before it lands. Started 2026-08-29; the August entries
below are the landings of that month, and everything earlier is in `git log`.

## 2027-01

- 2027-01-01 **Gram keeps the sound on once you turn it on**, for every video after it, until you turn it off; a new
  visit starts silent. Going into or out of full screen stays on the video you were watching instead of the one before.

- 2027-01-01 **Back after replying goes where you were.** Sending or cancelling a reply returns you to the thread you
  pressed Reply on, and Back from there is the board, at the post you had reached, not the reply box again. A reply
  written from a picture's comments in Gram comes back to those comments, and Back is the picture.

- 2027-01-01 **Gram's full screen shows the whole picture.** On a Pixel the screen started a little way down the
  page and the name and Save at its foot ran off the bottom; it now fills the screen exactly.

- 2027-01-01 **Four small things from the owner's recordings.** A device that knows its account no longer
  shows *Sign in* and "Mixes need an account" while it signs you back in. Back to a Gram board lands on the
  picture you left, not the first. A text-only Gram screen no longer shows its words through the name at
  the foot. Coming back from signing in, the page says so instead of showing the directory first.

- 2027-01-01 **Gram can go full screen.** A button beside the type on Gram's screen takes Forage's bar away,
  and where the browser allows it (Chrome on Android) the whole page goes full screen. The same button, or
  the browser's own way out, brings it back; leaving Gram does too. Safari on an iPhone cannot make a page
  full screen, so there only Forage's bar leaves.
- 2027-01-01 **A picture's comments open over it in Gram.** The comment button, or a tap on a post's words,
  slides the thread up from the foot of the screen; Close or Back puts you on the same picture you left.

- 2027-01-01 **Compact looks like old Reddit, made for a phone.** The words take at most three lines and a
  post's picture, video poster or link image is a small thumbnail at the right; a quote or a link is one
  line. A link with no picture keeps its card. Card is unchanged. The phpBB skins, which prefer compact,
  show boards this way unless you chose Card.
- 2027-01-01 **The top of a board is shorter on a phone.** The sort, type and view controls share one
  line when they fit, and a feed's description is one line until you tap it. On a phone-sized screen the
  first post now starts about halfway down instead of two thirds of the way.
- 2027-01-01 **Links in a post's words are underlined**, so they can be told from the words around them in
  every skin.

- 2027-01-01 **Forum is a list of threads.** Each topic is one row, as on Reddit. What was said about it
  waits behind *Show top replies* (or *Show 2 responses* when it has no replies yet), the board's own
  quotes and replies first. A topic that is on your board only because someone you follow quoted or
  answered it says so above it, such as "⤴ @friend quoted this". More adds that many new topics. The
  note that announced topics is gone.
- 2027-01-01 **Save is on Gram's column of buttons**, under share, as well as in the ⋯ menu. The two
  agree, and a second tap while the first is on its way does nothing.
- 2027-01-01 **Card size is a setting, not a board control.** It was already under *Settings*; the
  dial beside the sort is gone. The drawer now has a **Settings** row whether you are signed in or
  not, and the page is called Settings, not Preferences.

## 2026-12

- 2026-12-24 **Your ring is on the board, and works on every one.** *Mutuals · Follows · World* now stands
  above the board's name instead of in the side bar, and it filters feeds and hashtags too, which it used to
  leave alone. A line above the posts says what it left, such as "Follows · 3 of the 12 topics here", with
  *Show World* to bring everyone back. A stranger's post appears when somebody in your ring reposted, quoted or
  answered it, and opening it from the board opens its thread. Changing the ring no longer reloads the board. If the list of who
  you follow cannot be read, the board says so and offers *Try again*. *Exclude feeds and hashtags from your
  ring* is gone from the account page. World is still where a new reader starts.
- 2026-12-23 **Choosing Chirp is counted**, as choosing Gram is: that it was chosen, on which day and
  nothing else. The Usage data page lists it, and sharing off means it is never sent.
- 2026-12-24 **Gram no longer starts the wrong video while it signs you in.** With your ring on Follows, a video from
  the board itself could load for a moment before the people you follow appeared.
- 2026-12-24 **Forage loads as about ten files instead of a hundred.** A first visit downloads about half as
  many bytes of script. Nothing looks or works differently, and an installed copy updates by itself. A change is now
  published only after every check on it has passed. *About* links to the source code.
- 2026-12-23 **Updates to an installed Forage arrive whole.** Reopened within a few minutes of a new
  version, Forage could keep running the old one under the new one's name. A version is now stored
  complete or not at all, and a tab left open during an update can still load the rest of its files.
  *Settings* now compares your version with the one really deployed; it could say "current" when it was not.
- 2026-12-23 **The Usage data page's introduction is complete.** It now names the once-a-day counts
  (roughly where in the world, and what kind of browser and device), and says that sharing starts off
  in a browser that asks sites not to share your data. What is counted and sent has not changed.
- 2026-12-23 **Forum shows topics.** A post that quotes another now stands under the post it
  quotes, and a reply under what it answers, so the thing people are talking about comes first and is
  said once. *Show top replies* opens a topic's three best-liked replies in place, and *See all* opens
  the thread. **Chirp** is the layout Forum had: a row for every post. A line in Forum says so once,
  until you dismiss it. New sorts a topic by the last thing said about it; Hot and Top rank its own
  post. With a type chosen, a topic stays when its own post is of that type. A quoted post you
  already liked shows it. When you muted or blocked someone, or hid their post, a quote of them now
  says the post is hidden instead of showing their words, in every view.
- 2026-12-23 **You can add a hashtag to a mix from the mix's own page.** Open a mix's *Tune*
  page, type a hashtag under *Hashtags* and press *Add*: it is switched on in that mix, with
  its *Less · Normal · More* ready to set. Before, you had to join the hashtag somewhere else
  first. Adding one joins it, so it also appears in your sidebar and in Home.
- 2026-12-23 **Show only text, photos or videos, on any board; and a new Gram.** A control
  beside the sort picks the type, in either view, for this visit. A GIF counts as video and a link
  as text. *More* counts posts of the type, and a short board says how many it found. **Gram** is
  now one post per screen whatever the post is: the picture, the video or the words fill it, with
  the name and the buttons over them. A tap pauses a video, and it has buttons for that and for
  sound. **Clip is gone**: choose Gram and Video. If Clip was your default, Gram is now. Following
  a ring in Gram, Photo and Video still ask the people in it directly; All and Text show the
  board's own posts. Someone with no photo or video among their latest posts is asked once more
  before being passed over, replies with a picture or video are included when *Direct social tree
  PDS query* is on, and that read no longer skips posts by people who post many. The people's
  videos do not include GIFs, because Bluesky's own filter leaves them out. Posts with several
  pictures sent the newer way show them, and the dots under a set of pictures are small again on
  a phone.
- 2026-12-23 **What you do to a post now sticks, and Gram shows its pictures.** *Hide for me*
  takes the post off the board (it said so and left it there), and your account page can show
  hidden posts again. A post you delete stays gone. A like is still there after *More*; before,
  it was forgotten, and pressing again sent a second one. In Gram, a picture with alt text fills
  the screen instead of being a black box. In Clip and Gram, the replies button opens the thread
  on a mix too, and a board with little to show no longer loads page after page by itself.
- 2026-12-23 **Forage now sends its usage counts**, from the Bluesky view, while sharing is on.
  It is on unless you turn it off, and a choice you already made is kept. *Usage data* shows
  exactly what each report carries, and has the button. What was counted before today is not
  sent. The About page used to say nothing is sent anywhere, and that Forage has no login; it
  now says what is true of each view. The sandbox still sends nothing.
- 2026-12-22 **Forage counts how it is used, and shows you everything it counts.** A new page,
  *Usage data*, is in the drawer and under your account. It lists every counter (which kinds of
  page are opened, which actions are taken, roughly how long pages take to appear) with today's
  numbers and exactly what a report would carry. A count is a name and a number. It never says which board,
  hashtag, thread or person. **Nothing is sent yet**: today the counts stay in this browser.
  You can turn sharing off now, and it stays off. The sandbox counts nothing.
- 2026-12-22 **The shared library is brought up to date**, and it now carries the code for
  usage counts. Nothing in Forage uses that part yet: nothing is counted and nothing is sent.
- 2026-12-22 **"Jumpstart" is now "starter pack".** Forage had its own word for what Bluesky
  calls a starter pack; now it uses the same one everywhere. The pages moved with the word:
  the list is at `/starter-packs` and a pack at `/sp/…`. **Old links stop working** — a
  bookmark to `/jumpstarts` or `/j/…` says the page is not found. **An index file of your own
  made before today stops working too**, because the table inside it was renamed: Forage says
  *your index is version 1 — regenerate it* and shows its own index until you do
  (`docs/FEED-INDEX.md` says what to change). An old file kept on your account stays there
  until you press *Remove the old-format index from my account*. (owner, 2026-12-22)
- 2026-12-22 **Bringing your index back to this browser can no longer lose it.** Forage used to
  delete the copy on your account before this browser had stored its own. It now stores first,
  and leaves the account alone if it cannot.
- 2026-12-22 **Your ring changes the board you are looking at.** Choosing *Follows* on a
  loaded board used to leave the old posts up. The board now loads again under the ring you
  chose, says *Showing: Follows*, and carries the ring's name beside its sort menus; on a
  phone the drawer closes so you can see it. If the ring cannot be read, Forage says why and
  the pill goes back. A feed called *Mutuals* now says who made it, so it is not mistaken for
  the ring stop above it. (owner, from a screen recording, 2026-12-22)
- 2026-12-22 **Accounts you mute stay out of the first page.** Opening a feed cold could show
  posts by accounts you have muted or blocked, because the page was asked for before your
  settings had arrived. A board now waits for them.
- 2026-12-22 **Less on the page.** Clip and Gram no longer write a count of loaded posts over
  the picture. The panel of popular jumpstarts is gone from the side and foot of every board,
  which leaves Trending; *Browse jumpstarts* is still in the menu, and that page now leaves
  out packs that declare a language you have not chosen, and says how many. Most packs
  declare none, and those are still listed. (owner, 2026-12-22)
- 2026-12-22 **More answers.** The button under a board now says what a press adds (*More ·
  25*), says *Loading…* while it waits, says why and offers *Retry* when it fails, and says
  *That’s everything* at the end; pressing it used to look like nothing had happened. A press
  adds exactly that many posts, below the ones already there, on a feed and on a mix alike,
  and under *Settings* you can choose 10, 25 or 50 (*Posts per page*). The next page is
  fetched while you read, so a press is usually instant; a browser set to save data fetches
  nothing until you ask. Under Hot and Top, which rank everything loaded, the button has no
  number. A mix also keeps what More loaded when you change its view or come back to it, and
  never shows posts fetched under a ring you have since left. (owner, from a screen
  recording, 2026-12-22)
- 2026-12-22 **Signing in brings you back to where you were.** Start a sign-in from Trending,
  a thread or someone's profile and that is the page you return to; it used to be the last
  board you had open, or Home. The *Sign in* card no longer asks for a handle: *Sign in with
  Bluesky* goes straight to Bluesky's own page, as the button in the top bar always did, and
  *Another provider* opens with the handle field ready to type in. (owner, from a screen
  recording, 2026-12-22)
- 2026-12-22 **A trending topic keeps its address.** Opening one and reloading, or sending
  the link to someone, used to end at *Unknown feed*; the address now names who made the
  feed, so it opens anywhere. Signing in can no longer land on that page either: Forage
  remembers a board only if it can be opened again, and remembers none for a visitor who is
  signed out.
- 2026-12-22 **Following loads again.** Forage was asking for the first page in a way
  Bluesky's servers had begun to refuse (*HTTP 400*). When a server does refuse a page, the
  message now carries its reason, not only the number.

## 2026-10

- 2026-10-27 **A mix's rows line up.** On *Tune this mix* a source with a long name — *Stand
  Up Comedy*, *Bluesky Team* — pushed its own switch and weight dial onto a second line while
  the rows above and below kept theirs on the first, so the dials in one card sat at three
  different places and no column ran down the page. The name now wraps within its own block
  and the controls keep their column: every row in a card breaks the same way at the same
  width, so the switches line up and the dials line up, whatever the sources are called. The
  switch also reserves the same width for *On* as for *Off*, which it did not before. (owner,
  from the phone, 2026-09-16)
- 2026-10-27 **Your discovery index can follow you.** Under *Advanced → Discovery index* a
  second dial says where your own index is kept: on this browser (the default, as before), or
  on your atmo provider account — as the file itself, or as a link Forage fetches when you ask.
  Kept on your account, every browser you sign in on reads it and browse starts from yours, with
  your Add or Replace. A pasted or chosen file lands wherever it is kept. Forage's own index
  stays a file that ships with the app, is never written to anyone's account, and never takes
  back over a choice you made away from it: a file that cannot be fetched shows Forage's for
  that load and says why, and your choice stands. Off stays on the browser you flipped it on.
  Also found and fixed on the way: a file too big for this browser used to be announced as
  *Stored* while nothing was stored; the mode dial was wider than a phone and scrolled the
  account page sideways. (plan 2026-09-21-plan-own-index-on-the-pds; record
  `fyi.forage.feedindex`, one per reader, keyed `self`)

## 2026-09

- 2026-09-28 **The one-row top bar holds whatever font your phone draws with.** The 09-25
  change fitted the signed-out bar into a 320px phone with 9px to spare, measured in one
  font; a phone whose font draws *Sign in* and the View word a little wider still got two
  rows. Now the bar never wraps there: if the words need more room, the View dropdown's
  label is clipped (its arrow stays), and *Sign in* keeps its full size. (found by CI,
  whose Linux font measured the bar at two rows)
- 2026-09-25 **Signed out, the top bar is one row on the narrowest phones.** The bar used to
  show a grey stand-in for an account you did not have beside the *Sign in* link, and on a
  320px phone that was the button that pushed the bar onto two rows. Now *Sign in* is the one
  account control — a full-size button, one press to your atmo provider's authorize screen —
  and *Preferences* has its own row in the menu for anyone not signed in (the skin, the card
  size and the languages were always yours to change). Signed in, nothing changes. (found
  on the phones 2026-09-25; owner's decision)
- 2026-09-25 **With the data-servers beta on, Clip and Gram read from your people's own
  servers.** *Beta features › Direct social tree PDS query* used to change only how your
  ring is computed. Now, at Me, Mutuals, Follows or +1, a reel reads each person's clips or
  pictures straight from their own data server — the same posts, every picture and playlist
  address worked out from the record itself — and asks Bluesky's view only for the like and
  reply counts and the labels. The count line says *from their data servers*; if Bluesky's
  view does not answer, the reel still shows every clip and says *no counts or labels: the
  network's view did not answer* rather than printing zeros. (plan 2026-09-14-plan-clips
  Phase 6; owner's decision)
- 2026-09-25 **A reel one hop out looks at the first 300 people, and says so.** At the *+1*
  ring stop the people a reel could ask number in the hundreds of thousands for an ordinary
  account, so Clip and Gram there now ask the first 300 — anyone this device has seen answer
  with a clip or a picture first — and the count line says *from the first 300 of 4,812 people
  one hop out* rather than looking as if it had asked everyone. Every other stop is whole, as
  before. (plan 2026-09-14-plan-clips, Phase 0's number)
- 2026-09-25 **A clip in Clip mode loops, and the count line reads over any frame.** From
  the first look on the phones: a clip that reached its end sat at its last frame until you
  swiped — it starts again now, muted as before (a clip on a row still plays once). And the
  line at the top of the reel that says how many clips there are was hard to read over a
  bright clip; its shade is denser and the words carry a shadow. (plan 2026-09-14-plan-clips,
  the device look; owner's decision)
- 2026-09-21 **View modes: Forum, Clip, Gram.** In the top bar, beside the skin toggle, there
  is a dropdown, *View*: **Forum** is the rows you have today; **Clip** shows the board you are
  on as its clips, one per screen; **Gram** shows its picture posts (and GIF cards) the same
  way, with the alt text a person wrote as the caption. A mode is a way of showing a board,
  not a different board: the same posts, after your ring, your moderation settings, your
  content languages and the sort. Each frame is the post's own media at screen height with
  the post's own row under it — byline, words, reply, repost, like, share, the menu. Arriving
  in a mode lands you on the reel; the dropdown stays in the bar above it, so *Forum* is
  always one press away. The dropdown's choice lasts your visit; **Default view** on your
  account page (Forum unless you choose) is what a board opens in next time. **At a people stop** — Me, Mutuals, Follows,
  +1 — on a board your ring scopes (a mix, or a feed with the exemption off), the reel is the
  people themselves: Forage asks each of them for their clips or pictures, eight at a time,
  and asks for the next eight only when you reach the end; the count line says so (*5 clips
  from 11 people you follow*), and people who have answered with a frame before are asked
  first next time. **In Clip mode the clip on screen plays by itself, muted** — a new switch
  on your account page, *Play clips automatically in Clip mode*, following your device's
  "reduce motion" until you choose; a clip your moderation settings mark *warn* is veiled
  behind its label and never plays; with the switch off nothing is downloaded until you
  press. The memory sandbox has no reel yet (its posts carry no media). (plan
  2026-09-14-plan-clips; mock `plans/mocks/clips.html` v4, every Proposed frame a capture)
- 2026-09-16 **A picture-only post is its picture.** On a Bluesky board a post with no
  text used to print its picture's alt description above the picture as if the author had
  written it, in link blue, whether or not *Show alt text under pictures* was on. Now the
  picture stands alone, on the board and at the head of its thread, the way bsky.app shows
  it. A picture its author described carries a small *ALT* badge in its corner, as on
  bsky.app; the description itself is the picture's name for a screen reader and, if you
  switch the setting on, the caption under it. Real links, tags and mentions in a post's
  text keep their blue. (owner, from the phone)
- 2026-09-16 **A GIF is the picture alone unless you ask for its words.** A GIF card printed
  its title and site under the animation even with *Show alt text under pictures* off, and for
  nearly every GIF posted from Bluesky the title IS the alt text, so the setting was hiding one
  copy and printing the other. Off, the GIF now shows nothing under it, the way bsky.app draws
  it. On, the title, the alt and the site come back under the picture, each once: where the alt
  is the title it is printed as one line, and an alt the author actually wrote is its own line
  under the title. Screen readers are unaffected in both states; the name they read never
  depended on the setting. (owner, from the phone)
- 2026-09-16 **Save keeps your place.** Choosing *Save* (or *Unsave*) from a post's ⋯ menu
  used to repaint the whole board under the sheet, so the stream you were reading jumped
  and you lost where you were. The bookmark is written the same way as before; the page
  simply stays put now, and the next press of ⋯ reads *Unsave* as it always did. Nothing
  on the row shows saved state, so there was never anything to repaint. (owner, from the
  phone)
- 2026-09-16 **Delete lives in the ⋯ menu.** Deleting your own post or reply used to be a
  button in the action row, the one control there that was not about answering the post.
  It is now the last item of the post's or reply's ⋯ menu, named for what it takes
  (*Delete post*, *Delete reply*, *Delete part 2*), and only ever there when the record is
  yours. Choosing it opens a sheet that says once more what deleting does and asks; Cancel,
  Esc and a tap outside all keep it, only the red button takes it. A part's delete, which was
  a one-tap menu item, asks the same way now. Your own posts can be deleted from their row
  in a feed too, from the same menu. (owner, from the phone)
- 2026-09-16 **The like's buzz is one you can feel.** The vibration on a like or promote
  was 12 ms, a length the owner's phone did not register on posts or on comments; it is
  30 ms now, the shortest pulse that reads as a vibration rather than nothing. Off is still
  off, un-liking is still silent, and the Buzz on like setting now shows a 🔇 *silenced*
  chip when On would buzz nothing and why: a device with no vibration, or your reduced-motion
  setting. It updates as the setting changes. The one gate it cannot show is the phone on
  mute; the browser gives no way to see that switch, so the hint says so in words. For a
  phone that still feels nothing,
  `scripts/probe-haptics.html` opened on that phone says which of the four gates is shut.
  (owner, from the phone; plan 2026-08-29-plan-post-and-thread Phase 7's owed device run)
- 2026-09-14 **Follow everyone in a jumpstart — from Forage.** A jumpstart's page used to
  send you to bsky.app to follow its people; now *Follow everyone in it* leads to a confirm
  page that reads the list live and says what will happen first: how many follow records
  Forage will add to your account, in batches of 50, and who is skipped and why (you, anyone
  you already follow, block or mute, anyone your settings hide). Every follow it writes says
  which jumpstart it came through. If a batch does not go through, the page says how many
  landed and *Try the rest* re-reads the list, so nobody is followed twice. *Unfollow everyone
  in it* is the mirror — every member of the list you follow, whenever you followed them.
  Every member is a row on both pages with its own Follow or Unfollow button, so you can flip
  all or flip any. Signed out, both pages are readable and the button is the sign-in door. The first time
  Forage changes a follow graph on someone's behalf; the writes are counted in `AGENTS.md`.
  (plan 2026-09-14-plan-jumpstart-follow-all; mock `plans/mocks/jumpstart-follow.html`)
- 2026-09-14 **On a phone, posts run edge to edge.** The feed's posts no longer sit in a
  framed tile with a gutter either side: the column meets the screen edge, each post is
  its own full-width row with a thin rule in the skin's colour between posts, a picture runs
  the full width, and the four actions under a post sit evenly across, a step larger.
  Quoted posts and link cards keep their own frames. Desktop is unchanged. (owner, from a
  look on the phone; mock `plans/mocks/phone-feed-edge.html`, board-cards decision 11)
- 2026-09-14 **Surf's muted text clears AA on cards too.** Surf's muted ink was 4.47:1 on the
  elevated card surface, just under the 4.5 floor; it is a notch darker now (#586772, 4.74:1),
  and the skin test grades muted-on-card-2 for every skin so no other skin can slip there.
- 2026-09-14 **Browse feeds answers from the index when Bluesky does not.** Offline, or with
  Bluesky's view down, `/feeds` used to say *Discovery failed* with the whole index sitting in
  the app's cache; now it shows the index's rows alone, says *Bluesky did not answer* and why,
  and search keeps working from the file. Found on a phone the day the index shipped — the
  jumpstarts page already did this. (plan 2026-09-08-plan-feed-index-and-jumpstarts, Review
  Log Pass 5)

- 2026-09-09 **Browse feeds starts from an index — thousands, not 117.** A file that ships with
  Forage names the feeds and jumpstarts the network is worst at surfacing (Bluesky's popular
  list shows 117 of at least 56,000), built weekly by CI and cached with the app, so search is
  instant and works offline. Every row says whose it is — *Bluesky lists it*, *in the index*,
  *in N jumpstarts*. **Browse jumpstarts** is new: a jumpstart is what the network calls a
  starter pack, and the index knows which ones name which feeds. The index is **yours to
  replace** under Advanced on your account page — add your own file over Forage's, use yours
  instead, or switch it off. The right-hand panel is now a choice of panels, with Popular
  jumpstarts first. (plan 2026-09-08-plan-feed-index-and-jumpstarts; ADR-005)

- 2026-09-08 **Beta features, and the first one: Direct social tree PDS query.** Your
  account page gains a Beta features section beside Advanced. Its first switch, off by
  default, reads your social tree — the Mutuals and Follows your ring is built from — by
  querying the PDSs that hold the follow records directly (the pds-walker library, vendored
  and pinned) instead of asking Bluesky's worldwide view. It keeps working when that view is down and remembers
  what it learned on this device. It changes how the ring is computed and nothing else:
  boards still come from the worldwide view, and World is that view by definition.
- 2026-09-08 **A mix can follow you.** On a mix's page under Your mixes, **Save to PDS** moves
  it into your account — Home's tuning included — so every Forage you sign into deals the same
  board, and **Remove from PDS** brings it back to this device. A saved mix is readable by
  anyone, like your follows, though it only means something to a client holding your own
  subscriptions. Switches, weights and renames on a saved mix write straight through; if the
  write fails, the switch goes back and says so. Two Forages disagreeing about Home resolve to
  whichever saved last, and the page says a second record was set aside. The record type,
  `fyi.forage.mix`, is new and unpublished as a namespace for now, like hashtag subscriptions.

- 2026-09-08 **Mixes: one board from everything you subscribed to.** Signed in, you now land
  on **Home**: the accounts you follow, every feed you saved and every hashtag you subscribed
  to, dealt into one list a few at a time from each. It is a new **Mixes** section at the top
  of the sidebar, and **Your mixes** below it is where you tune one: every subscription is a
  row with an on/off switch and a weight — Less, Normal or More of that source. The weight is
  a share of the deal on the default sort, and under Top and Hot it lifts a small feed's posts
  against a big one's; New stays strictly by time and says so. Switch a row off and it is not
  fetched at all; switch it back on and it comes back at the weight you had. Make your own
  mix — it starts empty and takes only what you pick — and it appears in the sidebar too.
  Home stays complete on its own: a feed you save tomorrow is in it tomorrow. A mix is inside
  your ring (a feed opened by name still is not); a source that fails to answer is named
  under the toolbar rather than sinking the board. Mixes live on this device for now.

- 2026-09-04 **Inside your ring there is nothing else, with one hole for practicality.** At
  Mutuals or Follows, a thread used to show every stranger who quoted the post as a blank
  "[removed]" row, which read as a pile of deletions. They are simply absent now, the same as a
  stranger's reply. The one exception is new and on by default: on a post from someone in your
  ring, the replies and quotes from outside it show, or you could not follow the conversation.
  Turn it off under Advanced on your page and the ring is airtight. And the ring pill at the top
  of a thread now greys out a stop nobody on that thread belongs to, with the reason on hover,
  instead of offering a Mutuals you would press only to see an empty page. Feeds and hashtags
  keep their own setting and stay out of the ring by default: a feed you open by name is that
  feed, whole.

- 2026-09-04 **Share a Bluesky post straight into Forage.** Install Forage on Android and it
  turns up in the share sheet next to everything else. Share a post from the Bluesky app —
  Blacksky and the other clients in that family work too — and it opens here as a thread:
  the post as one plain post, the author's own "1/2 · 2/2" continuation folded into its body
  the way Forage already reads a numbered thread, and the replies underneath. Share any part
  of the chain, not just the first; it opens the whole thread either way. Profiles, feeds and
  hashtags come across as well, and land on the account, the board and the tag. If what you
  shared is not a Bluesky link, Forage says so and hands the link straight back rather than
  swallowing it. **Not on iPhone or iPad**: Safari has never shipped the web standard this
  needs and there is no way around that from a web app, so on iOS it is still copy and paste.
  If you already have Forage installed, the share option appears once your browser re-reads
  the app's manifest. (owner: "I want to be able to share from the official Bluesky app …
  and share with Forage as a target when it's installed as a PWA")

- 2026-09-04 **A post your ring hides now says so, instead of looking deleted.** If your ring
  is set to Mutuals or Follows and you open a link to a post from someone outside it, the page
  used to show a byline reading "[removed]" above nothing at all — a policy working exactly as
  asked, wearing the face of a broken app. It now names what happened, and the thread's own
  ring pill is right there to widen it for that thread alone, leaving the rest of the site
  where you left it. This became worth fixing the moment posts could arrive by share, since a
  shared post is nearly always from a stranger.

- 2026-09-04 **The five ring boards are gone; the ring is only a setting now.** `/r/me`,
  `/r/mut`, `/r/fol`, `/r/hop` and `/r/world` no longer exist. The day before, the ring stopped
  being five places you go and became one pill that scopes what you are already reading (see the
  entry below), which left those five addresses as a second way to do the same job — so they
  have been retired rather than left to drift. Two things a reader may notice. A bookmark to one of them will not
  resolve; the board it showed is now whichever board you are on, with the pill set to that
  stop. And **World was also a board** — the one surface that merged your timeline, your saved
  feeds and your subscribed hashtags into a single newest-first stream — and nothing replaces
  it: your feeds and your hashtags are still there, each on its own board, but they are no
  longer woven together anywhere. Signing in with nothing remembered now lands you on
  **Following**, which is the same board `/r/fol` always was underneath.

- 2026-09-03 **One control now decides how close everything you read comes from.** The left
  nav used to carry five "Your ring" rows — Just me, My mutuals, My follows, one hop out,
  World — and each was a place you went. They have been replaced by a single pill at the top
  of the page, and it no longer takes you anywhere: it scopes what you are already looking at.
  Set it to Follows and every board, thread and search result holds only people you follow.
  Set it to Mutuals and it holds only the ones who follow you back. World is how you get
  everything back, and it is the default, so nothing changed for anyone who does not touch it.
  Turning your ring down never turns your moderation off — blocks, mutes and muted words apply
  the same at every stop; the ring only ever takes more away, never gives any of it back.
  Feeds and hashtags are left alone by default, on the grounds that you went and asked for
  those by name; there is a switch under Advanced on your account page if you would rather your
  ring reached them too, and a quiet feed can then look empty, which is the switch working.
  The same page lets you choose which stops the pill offers — add "one hop out" if you want it,
  drop Mutuals if you do not. World is always offered, because it is the way back.

- 2026-09-03 **Your reply to your own post is a reply again, and Delete stops being a
  trap.** Forage reads a chain of replies you write to your own post as more of the post —
  the 1/3, 2/3, 3/3 shape — and shows it under the post rather than as comments. That is
  still what it does, and it is what Bluesky does too. But a part of it used to arrive as
  bare words: no number, no time, no way to link to it, and no way to delete it on its own.
  So a comment you left on your own post read as something you had written into the post,
  the card claimed "1 reply" over a list saying "No replies", and the only Delete on the
  card was the post's — press it and the post went. Now a thin line and a small "2/3" open
  each part, so the post still reads as one narrative, and that part's own menu holds when it
  was written, a link to it, and **Delete part 2** — named for the part. The post's button
  says **Delete post**. And the count is the list, so it can no longer claim a reply the page
  does not show. Two more fixes underneath: the part that continues a post is now
  the **oldest** one you wrote, not whichever the server happened to rank first — a two-part
  post could render back to front — and a post in parts says so ("3 parts · 11 replies").
  (mock `plans/mocks/self-thread.html`)

- 2026-09-03 **Deep threads read like conversations again.** A long back-and-forth used to walk
  right off the side of a phone: every reply stepped 14px further in, so by the tenth the words
  had 158px to live in — about twenty characters a line — and names were cut to "Thes…" with
  like counts broken across two lines. Most of those steps were saying nothing. A step in means
  "this branched", and a two-person conversation never branches: each reply is the only reply.
  So a comment with exactly one reply no longer indents it — the thread guide runs straight on
  through, and past the second level on a phone (the fourth on a desktop) a reply keeps its full
  width however deep it goes. Nothing is hidden to do it. Separately, replies five levels down
  and further now arrive folded behind one line saying how many there are ("⊕ 6 replies"); press
  it and the whole branch opens where it stands, without leaving the page or losing your place.
  Shallower conversations are untouched. Links to a single comment still work into a folded
  branch. Both numbers are yours: under **Advanced** on your account page, **Deep threads** decides
  where the indent stops (Auto, or a level you pick, or never) and how deep replies arrive open
  (3, 5, 8 levels, or never fold). Turn both off and threads look exactly as they did.
  (owner: "we have deep nested threads not collapsed by default … it can get a little hard to follow
  and read"; "I think the settings should be adjustable for the user in advanced on their profile")

- 2026-09-02 **Two follow-ups to the GIF work: nothing vanishes, and Tenor got cheaper.** If you
  reply to your own post to continue a thread, Forage folds those parts into the post itself —
  but it was only keeping your words. A picture, a video, a link card or a GIF on any part after
  the first was dropped without a trace. They all show up now, each under the words it belongs
  to. Separately, Tenor GIFs now play Tenor's own video the way klipy ones already did: on one
  measured GIF that is 79 KB instead of 4.2 MB for exactly the same animation, fetched from
  Tenor itself rather than through anyone else. (owner: "cna you fix 1 and look into 2?")

- 2026-09-02 **GIFs play, and you decide whether they start on their own.** A GIF posted from
  Bluesky arrives dressed as an ordinary link card, and Forage believed the costume: you got a
  frozen thumbnail with a link out, and — because Bluesky hides alt text inside the card's
  description — the same words printed twice underneath. Now a GIF is a player. Tap anywhere on
  it to pause, tap again to carry on. Under Preferences, **Play GIFs automatically** decides
  whether they start by themselves; if your phone or laptop is set to reduce motion, they wait
  for you until you say otherwise. Turned off, nothing is downloaded until you press — which on
  the GIF that prompted this is 8.8 MB you do not spend. Where the record gives us one, the
  cheaper video is what plays instead of the GIF itself, from the same site the post already
  points at. And under **Advanced**, a new **Show alt text under pictures** switch prints the
  description an author wrote beneath a picture or a GIF; it is off to begin with, and turning it
  off has never hidden anything from a screen reader. (owner: "the gif shuld show a play/pause
  overlay … not just tha tpost, but that TYPE of post")

- 2026-09-02 **The refresh button now notices on its own when you come back.** Since it landed
  it has only looked when you pressed it, which meant the count never appeared unless you went
  asking, and a reader deep in a board pressed twice — once to look, once to take. Now coming
  back to a board you were reading checks for you: press Back out of a post, or wander off and
  return later, and the button already knows whether anything arrived while you were gone. It
  still never puts those posts in front of you unasked — the board holds exactly where it was
  and taking them is still the press. Nothing polls while you read, so the app asks the network
  once per return and not on a clock. (owner: "on return to board")

- 2026-09-02 **Press Back and you come back to your place in the feed.** Reading down a board,
  opening a post, and pressing Back used to put you at the top of a freshly reloaded feed — and
  if you had pressed More to load further pages, those were gone too, so the place you wanted
  no longer existed. Now the board is still the board you left: the same posts in the same
  order, every page you had loaded, and you are where you were in it. This works on a phone
  and on a desktop, going Back and going Forward. It also works when you *walk away* — leave a
  board for another one and come back to it later by any route, and it puts you where you
  stopped rather than at the top. If you want the top, the board's own entry in the left nav
  takes you there, which is what tapping the thing you are already on has always meant.
  Two quieter improvements came out of the same work. Opening a board used to fetch it **four
  times** over; it now fetches once. And a board no longer jumps under your thumb when a
  picture finishes loading and its frame resizes — the app remembers the shape of a picture it
  has already seen, so scrolling back up a board is steady where it used to shift.
  Unchanged on purpose: opening a post still takes you to the top of it, because that is where
  you start reading. (owner: "I want to browse the feed, go into a particular post, hit back
  and come back to my place in the feed"; plan `2026-09-01-plan-feed-position-and-updates.md`,
  phases 0–4)

- 2026-09-01 **A refresh button that tells you whether it is worth pressing.** The board's
  control bar now ends, at the right edge of the feed column, with a refresh button. Press it and
  it looks: if nothing has arrived it goes quiet again, and if three posts have it says "3 new"
  and waits. It waits on purpose — posts are never slipped into a feed you are reading, which is
  the thing that makes you lose your sentence, so taking them is a second press and that press
  puts them at the top. If you are far enough down that the bar has scrolled off, the count
  follows you as a pill above the board and stands down again the moment the bar is back in view,
  so there is never more than one of it and never any of it when there is nothing to say. The
  count is announced to a screen reader as well as drawn.
  **What it does not do yet:** it only looks when you press it. Nothing checks in the background,
  so the button will not light up on its own while you read — deciding when it should look is the
  next piece of this work, and so is keeping your place in the feed when you press Back, which
  this change does not address.
  Two things moved to make room, and they are worth naming because you will see them: the
  control bar now spans the whole width of the feed column instead of huddling on its left,
  which puts the density and card-size dials where they always looked like they should be —
  at the column's right edge, next to the new button. (owner: "put a refresh indicator and
  button to refresh on the top of the post feed stack, on the same horizontal line as the
  sort control bar, right aligned over the feed column";
  plan `2026-09-01-plan-feed-position-and-updates.md`, D9/D13/D14)

- 2026-09-01 **The thread's guide lines meet again on a phone.** Under every reply that has
  replies of its own, a line runs down from the avatar and each child branches out of it into
  its own. On a narrow screen that branch was drawn eight pixels to the left of the line it was
  supposed to leave — a short hook hanging in the margin beside the rail rather than joining it,
  which is why a thread read as two sets of guides ignoring each other. On a desktop it had
  always been right, which is why it went unnoticed: the offset was a fixed number that only
  matched the wider indent. It is now derived from the indent, so the two meet at any width.
  Replies on a phone are indented exactly as before, and the branch there is a straight
  continuation rather than a curve: at that indent the reply's own avatar begins where the line
  comes down, and there is no room to curve into it without pushing deep replies off a small
  screen.
  (owner, on a phone frame: "why do these thread guides not line up?")

- 2026-09-01 **A reply shows what it is showing you.** A reply's picture, its video, its
  link card and the post it quotes never rendered in a thread here: the reply's words came
  through and everything else was dropped before any of it reached the screen. With words
  above it the loss was quiet — a sentence where bsky.app showed a sentence and a photograph.
  With no words it was total: a reply whose entire content is a picture, or a quote of
  somebody else's picture, drew a name, a timestamp and an empty row. All of it renders now,
  through the same stage, carousel, link card and quote card the feed and the post page
  already used, so a reply is worth the same as a post — the reader's picture-size and
  "pictures at once" settings included. A quote-response still shows no card for the post it
  quotes, because that post is the one directly above it.
  (owner, with a live example: "reply with an image that doesn't load")

- 2026-09-01 **The signed-out board says less, and says it in the right places.** Six changes
  the owner found reading forage.fyi without an account. Discover's own description —
  "Trending content from your personal network" — is a promise to somebody with a network,
  so signed out it is not shown at all; every other feed still quotes its description
  verbatim, including feeds that say nothing, which still get the sentence explaining that
  they say nothing. The line above it now reads "Curated by Bluesky" rather than "Curated by
  @bsky.app", using the curator's own chosen name with the handle kept in the tooltip and the
  link, the way every other name in the app works; a curator who has set no name is still
  shown their handle rather than an invented one. That line now runs the full width of the
  feed's box, so the curator sits at its right edge instead of stopping short of it. On the
  left, `Bluesky` is no longer one of the two boards you are handed before you have chosen
  anything — Trending moved up into its place, out of the group below the rule, so a guest's
  Feeds list is Discover and Trending; `/f/bsky.app` is still there to open from the home
  page. On the right, the Feeds box is gone: it listed the same boards the left nav lists,
  beside it, under a heading pointing where the nav's "Browse all feeds" already points.
  And the two side columns are now PINNED, like reddit's: scrolling moves the middle column
  and leaves the navigation and the rail where they are, each getting its own scrollbar if it
  outgrows the window. The page itself is still what scrolls, so the scrollbar, the space bar,
  Back, and every in-page link go on meaning what they meant.
  (owner: "remove this from 'discovery' bc the user is logged out and that's confusing …
  don't remove every feed description this is specifically for discovery", "is there 'human
  readable' version of that?", "attribution like 'Curated by @bsky.app' should be right
  aligned inside the feed information box", "remove Bluesky from the default feed on the left
  under Discovery … and put 'Trending' in its place", "remove this duplicate box on the
  right", "can we make the center column scroll independently like reddit.com?")

- 2026-09-01 **Top's timeframe now offers only what the board can actually answer.** The
  owner asked whether "this month", "this year" and "all time" did anything. Measured: on a
  feed board they mostly did not. A feed generator publishes no way to ask for a date range,
  so Forage widens the board by paging backwards on a budget — eight pages — and against the
  live Discover feed that reaches about **29 hours**. "This week", "this month" and "this
  year" therefore ranked the same 240 posts in the same order: three names for one answer.
  "All time" was worse: it was the one choice that skipped the widening altogether, so it
  ranked *fewer* posts than "this year" did. A feed board now offers **Today · This week ·
  All time**, and All time is the widest walk rather than the absent one, so asking for more
  can no longer give you less. Hot widens the same way Top does — the window means the same
  thing under both, and only one of them was honouring it. Hashtag boards are untouched and
  keep all five: there the window is a real search query over every post that matched, which
  is the one place the limitation genuinely lifts. Carrying "this month" from a hashtag board
  to a feed board now widens to All time and says so, instead of leaving a control reading
  "Today" over a board answering something else.
  (owner: "tell me does 'top' month, year and all time really do anything?")

- 2026-09-01 **A quote post shows what it quotes — the video included.** When someone posts a
  comment on top of somebody else's post, the feed used to show only the comment: a sentence
  like "is it so bad to expect our leaders to have a decent command of the English language?"
  standing over nothing, with no way to tell what it was about without opening the thread. Now
  the quoted post travels with it, in the feed and on the post page alike, and it brings its
  own picture, video or link card with it — the clip a quote post exists to point at plays
  right there, in place, instead of being invisible on one screen and absent on the other.
  Two smaller honesties came with it: a quote whose original has been deleted, blocked or
  detached now says so in a line of plain words rather than drawing an empty card attributed
  to "[unknown]", and quoting a *feed* (not a post) no longer draws a blank post card at all.
  The quoted author is named the way everyone else in the app is named, too: by the name they
  chose, with their handle kept in the tooltip and read out by a screen reader beside it —
  this card was the one place still printing a raw `handle.bsky.social` at people, and its
  author link now goes to their board here rather than out to bsky.app.
  (owner, with a live example: "we are not representing the quoted content … until you enter
  the post page, both in terms of showing what's being quoted and rendering the video", and
  "the name in the quote box … should be the human readable alias name")

- 2026-09-01 **A post's own words, as its author wrote them.** A news post — the kind with a
  link card under it — used to render its whole text as a large bold serif headline with every
  blank line squeezed out of it and the article's own address printed, unlinked, in the middle.
  On a phone that headline filled the screen and the card the post was about sat below the fold.
  Now the post's words are words: the author's paragraph breaks are kept, links, `#tags` and
  `@mentions` are live wherever they appear, and the trailing address is left off when the card
  right below already carries it in full. The same is true in the replies, which until now
  showed every link in a comment as dead text, and a link whose page has no picture finally
  gets a card of its own instead of vanishing. The counts move too: how many replies, reposts and
  likes a post has now sit on the same line as Reply, at the bottom of the post — they used to have
  a row of their own between the words and the picture, which split the post from the thing it was
  about. (owner: "our version of this post is much less readable", and "can we move the reply count,
  repost count and upvote count down to the line where the reply button is now?"; mock post-text v2)

- 2026-09-01 **One line down a repost, not two.** A post that quoted the thread's post used to
  carry two vertical lines: a coloured bar on its outer edge, plus the grey rail every comment
  with replies draws under its avatar — with the bar's indent pushing the whole node right of
  everything around it. Now the repost's own rail *is* the mark: the line under its avatar is
  drawn in the accent colour, and it is there whether or not anyone answered — running into the
  first reply's elbow when there is one, and stopping at the bottom of the repost otherwise. The
  outer bar and its indent are gone, so a thread reads as one column of lines and a repost still
  says plainly that it is one. (owner: "so many lines"; mock feed-row v14, decision 34)

## 2026-08

- 2026-08-31 **Bluesky videos play on Chrome again.** A clip on Chrome — on Android especially —
  put up its poster and then went to a broken-media symbol at 0:00, with nothing said about why.
  Forage was asking the browser whether it could play the video and believing the answer; Chrome
  147 says yes and then cannot. Forage now decides for itself which player a clip needs, so
  Chrome, Edge and Firefox all get the small player that actually plays these videos, Safari
  keeps playing them itself (and still downloads nothing extra), and a browser that promises more
  than it can do is quietly retried on the other player instead of leaving a broken box.
  (owner, live on forage.fyi; upstream video-dev/hls.js#7827)
- 2026-08-30 **Tags in the text, not twice; the row opens the thread; links, YouTube and video
  play in place; a Bluesky skin; "Open on" follows your provider; bigger names.** A post's #tags,
  links and @mentions are now live in its text on the board, and the chip row that repeated the
  tags is gone. The post's words are text (a link post's included) and a press on the row's own
  ground opens the thread, the way bsky.app's card does. A link's card stands its picture on the
  stage, centred, with the title, description and host under it; a **YouTube** link says so and
  plays in place on a press; a **Bluesky video** plays in place too (Safari natively; other
  browsers load a small player on the press). Settings → Skin gains **Bluesky** (light and dim) —
  bsky.app's colours, and the like is a heart there. The ⋯ menu's "Open on …" names your
  signed-in provider's app when it has one (today: bsky.app; Blacksky, EuroSky and Northsky
  are providers without a web app, so it still says bsky.app). Bylines read at the post's size.
  (mock feed-row v13, decisions 27–33; E's hashtags as option 1)
- 2026-08-30 **⟳ reposts, or quotes with a comment.** In a thread every post and comment carries
  ⟳ with one figure — reposts and quotes together, the way bsky.app counts it. Pressing it opens a
  sheet: add a comment and **Post** to quote it (a post of yours that shows this one; it appears
  under it here once the thread refreshes), or Post with nothing to repost it as it is. A post you
  already reposted offers **Remove repost**. (mock feed-row v12, decision 25)
- 2026-08-30 **Reply at the bottom of the post; a quote's bar on the quote only; Browse hides
  the dead by default.** In a thread, **Reply** now sits at the bottom right of the post, under
  its picture and its quote; the like row stays under the text with the like at its right. A
  post that quoted the thread's post keeps its coloured left bar, but the replies under it no
  longer share it — they thread like any reply. **Browse feeds** starts with *Hide inactive*
  on for the popular list too (that day 46 of 111 were stale, empty or not answering); the line
  says how many went, and unchecking brings them back. (mock feed-row v11, decisions 23–24, 26)
- 2026-08-30 **The post under your pointer lights up.** On a desktop, moving the mouse over a
  post no longer underlines its text; the whole row takes a subtle highlight instead, the way
  bsky.app and reddit do it, in every skin's own colour. Phones are unchanged — a tap never
  leaves a row lit. (mock feed-row v10, decision 22)
- 2026-08-31 **The thread opens with who wrote it; the reply box is Bluesky's shape.** A thread's
  top line is now the author — picture, chosen name, provider mark, time — with the board's
  `f/…` link at the right; the like row keeps the reply count and Reply. On the reply page the
  box has Cancel · Send on top, **image · GIF · emoji** at the bottom left (images need alt text
  before Send; GIF takes a .gif from your device) and the **300-character count with a ring** at
  the bottom right. The box above a feed reads **39.4k likes · Curated by @bsky.app** on one
  line — the curator a link to their bsky.app profile — with the description under it, and
  is outlined. The `f/…` line under every post on a Bluesky board is gone (it named the board
  you were already on). A profile page (`/u/handle`) has **Follow**. In a thread, a comment's
  **like sits on its action row** beside Reply and share, not in the margin. (mock feed-row v9)
- 2026-08-30 **Two picture skins: Surf and Nebula.** Settings → Skin now offers **Surf** (sand,
  a sunset band with a line of foam along its edge, ocean-blue links; *night swell* after dark)
  and **Nebula** (a starfield with violet and teal nebula veils, an indigo-to-teal band, a soft
  cyan glow on the wordmark; *observatory* on the light side), each with both sides. These are
  the first skins that carry artwork, not only colour — and the artwork never sits under text:
  cards stay solid, and every colour in a band or page gradient is checked against the text on
  it. (plan 2026-08-30-plan-warm-skins § Graphical skins) [device: android]
- 2026-08-30 **Five new skins, each with a lighter and a darker side.** Settings → Skin
  now offers **Rosewater** (blush paper and raspberry links; plum after dark), **Lavender**
  (lilac and violet; twilight after dark), **Apricot** (cream and terracotta; espresso
  after dark), **Seaglass** (mint and white with a coral hover; deep water after dark) and
  **Cornflower** (the phpBB blue on white cards and sky-tinted paper, rounded rather than
  squared; midnight after dark), beside the four styles already there — the classic phpBB
  board included, unchanged. The ☾/☀ control switches sides on all five. The four warm ones
  are inspired by the pink, purple, orange and mint styles of the classic phpBB era, not
  copied from any of them, and every text pairing in every one clears AA. Also repaired:
  on Usenet gray after dark, a removal notice was painted in a red meant for a light page
  (1.93:1); it is now legible. (plan 2026-08-30-plan-warm-skins) [device: android]
- 2026-08-30 **The feed row agrees with the phone.** A post's picture now shows in the feed at
  both densities — Compact (the phpBB skin's preference) had dropped it and shown a 40px
  thumbnail or nothing, while the thread page showed the picture. A Bluesky post's text is set
  as text, not a bold heading, on the row and at the top of its thread. The action row is
  Bluesky's: replies · reposts · like · share in four equal cells, so it stays one line under
  four-digit counts and lines up row to row; the like sits where the heart does and loses its
  box; the replies cell shows the number, with "270 comments" as its name for a screen reader
  and a hover. On an author board a row's breadcrumb reads `@handle` and opens that board
  (`f/pds.ls` opened "Unknown feed"). Bylines show the **name a person chose** — the handle
  is the name's tooltip, and shows when no name was chosen — with a small **provider mark**
  beside it (the butterfly for a bsky.social account, an atmosphere ring otherwise);
  Settings → *Provider mark* switches the mark off. The share control's glyph is the
  tray-and-arrow icon, not the small ↗. **Replying is a page:** the thread's Reply sits at the
  right of the like's row and opens `/reply`, with the post you are answering above the box;
  under a comment, Reply drops a simple box — Send or Cancel. **A reply you started is kept
  in this browser** until you send or discard it (it survives Cancel and a reload). The dashed
  `DL-010` / `DL-011` chips over a board are gone — they belonged to the divergence ledger,
  not to readers. The board's sort now reads **Default** · Hot · New · Top ("Feed order" was
  the ledger's word for it). (mock feed-row v5, from the owner's 2026-08-30 phone screenshots; plan
  pending on the captures)
- 2026-08-30 **A link to a reply lands on it, and a board row's name holds its line.** Opening
  a link to a specific reply in a thread now scrolls to that reply and keeps it marked, even
  when the thread also has quotes (before, the page said "Viewing one comment" and sat at the
  top). On the board, a long Bluesky handle no longer wraps a post's byline onto two lines.
  (plan 2026-08-29-plan-post-and-thread / board-cards, mock v20 / v9 — the captures pass)
- 2026-08-30 **A reply's name holds its line, and every reply offers Reply.** In a thread, a
  long Bluesky handle no longer wraps the byline onto two or three lines and pushes the ⋯
  down with it: the name shortens with an ellipsis and the time and ⋯ stay where they are.
  Every reply and quote in a Bluesky-view thread now has ↩ Reply on its action row, and the
  composer opens under the one you answered (before, only the post itself offered Reply).
  (plan 2026-08-29-plan-post-and-thread, mock v18 — the alignment pass)
- 2026-08-30 **Content languages follow your browser until you choose.** A fresh device
  now filters boards to the languages your browser asks for (among the eight Forage lists;
  a browser asking for others filters nothing), the board still says how many posts that
  hid, and the settings card names what it picked. Ticking a box or pressing *Show every
  language* makes it your choice, and that choice sticks across reloads — it no longer
  falls back to the browser. (claude/browser-langs)
- 2026-08-30 **The column and the rail.** The page is a 680px column of posts with a slim
  navigation on the left and a quieter panel on the right — suggestions, feeds, and the
  sign-in card when you are signed out; nothing sold. Settings → *Side panel* turns the
  panel off, and the column takes the middle. On narrower screens the panel folds under the
  posts; on a phone the sign-in card leads and the suggestions follow. (plan
  2026-08-29-plan-board-cards, branch C)
- 2026-08-29 **Pictures stand on a stage.** A picture in a card fills the card's width on a
  framed stage — centred, whole (never cropped), a blurred copy of itself behind it, black
  bands for video — instead of a small thumbnail in a half-empty tile; the frame is sized
  before the picture loads, so the board does not jump. The preview-size slider is gone: a
  **card size** of 1–4 (on the board's toolbar and in Settings) sets how much room a post
  takes, 4 being the full stage. A post with more than one picture is a carousel (dots,
  arrows, swipe, arrow keys, and it says "picture 2 of 4" to a screen reader); Settings →
  *Pictures shown at once* raises how many stand side by side in a grid before they fold.
  (plan 2026-08-29-plan-board-cards, branch B)
- 2026-08-29 **The board's small honesties.** Signed out, the like count is a pill you can
  press: a person glyph instead of the arrow, "Sign in to like" on hover, and a tap opens the
  sign-in sheet instead of doing nothing; the ⋯ on every post and comment ends with *Sign in
  to like, save and reply*. Every post now carries the same ↗ share as a comment, last on its
  action row, beside a replies pill that opens the thread and a repost count. The
  Card/Compact dial wears the sort bar's pill dressing in the same row. And the top bar is
  pinned — it stays put while the board scrolls under it (it was meant to since the first
  version; the rule had nowhere to stick). (plan 2026-08-29-plan-board-cards, branch A)
- 2026-08-29 **A reply's arrow likes again, from the middle of the reply.** In the Bluesky
  view, signed in, pressing the count-over-arrow under a reply's avatar did nothing — it was
  the read-only count wearing the button's clothes, and a second press could not have
  un-liked anyway (the reply carried no like rkey). Now it is the same real like the post's
  pill is, both ways. The stack also moved from the bottom of the avatar column to the
  vertical middle of the reply's body. And shrinking the window past the sidebar breakpoint
  no longer leaves the sidebar sitting open as an undimmed drawer — it closes until you
  press ☰. Opening a post from a board now lands at the top of the thread instead of at
  the board's scroll offset. And an author's picture is their picture — not their picture
  under two initials. (claude/thread-vote)
- 2026-08-29 **Every comment has an address.** The small ↗ at the end of a comment's action
  row (and the ⋯ menu's Copy link) copies a permalink; opening one shows the whole thread
  landed on that comment — marked, its ancestors open, its siblings folded, with a
  "viewing one comment — see the whole thread" bar. In the Bluesky view a pasted reply link
  now opens its thread from the top, focused on the reply, instead of the reply alone.
  (plan 2026-08-29-plan-post-and-thread, branch E)
- 2026-08-29 **Threads read like threads.** The full-height collapse gutter is gone: a
  comment's replies hang off its avatar on a rail, each reply drawing its own elbow, and a
  comment that has replies carries one ⊖ on its action row (⊕ *n replies hidden* when
  folded). A direct reply to the post has no rail at all. The vote is one control — a
  `▲ 35` pill on posts, a count-over-arrow pill under a comment's avatar — that presses
  like a button and reads as a plain count when you cannot vote. A like buzzes on phones
  that can (Settings → Buzz on like; off with reduced motion). A quote-response is a
  walled comment with the same header and controls, plus a ⟳ that really reposts. (plan
  2026-08-29-plan-post-and-thread, branch C)
- 2026-08-29 **The ⋯ menu.** Every post row and comment has one — a popover on a desktop, a
  bottom sheet on a phone. Copy text · Copy link · Open on bsky.app · Save, then Mute thread
  · Mute words & tags, Hide for me, Mute account · Block account · Report. Save is your
  Bluesky bookmark (private, server-side); Mute words writes your Bluesky muted-words
  setting; Hide is this device only; Report goes to your moderation service through a
  sheet, not a `prompt()`. A signed-out reader sees the three things anyone can do. On the
  memory demo the same menu holds Save · Report and the steward actions. Save, Report and
  the steward buttons left the comment action row. (plan 2026-08-29-plan-post-and-thread,
  branch B)
- 2026-08-29 **Posts and comments open with a byline** — the author's picture (initials
  until it loads, or when the account has none), their name, a bare time (`1d`), and a
  ⋯ slot top-right, the same on a board row and on every comment; the masthead's account
  control shows your real picture. The ⋯ does nothing yet — its menu is the next
  landing. (plan 2026-08-29-plan-post-and-thread, branch A)
- 2026-08-29 The sign-in sheet's front page is the servers you can join from here — Bluesky,
  Blacksky and, new, EuroSky (`eurosky.social`, open signups). Invite-only servers
  (Northsky) moved behind **Another provider**, next to the handle field, still with Sign
  in. The sheet asks you to choose your *atmo* provider, and glosses the word.
- 2026-08-29 Records are validated against their lexicon on read-back, because a real PDS
  accepts a `fyi.forage.tagsub` record missing every required field with a 200 — a lexicon
  binds the app that wrote it and nobody else (W17).
- 2026-08-29 A hashtag subscription can be private or public, chosen per tag (P5).
- 2026-08-28 Ring boards separate Posts · Replies · Reposts, and a reply links its parent.
- 2026-08-28 The literal `[image]` placeholder is never printed where the media can show.
- 2026-08-28 The ring ladder is a left nav, and `/` follows a landing rule.
- 2026-08-27 Counts read as English; auto-collapse is retired and the score is what it is —
  likes; downvotes are gone from both populations (DL-011 retired).
- 2026-08-27 The skin picker is family-shaped — one identity per row, light and dark as
  entries, the ☾/☀ control visibly disabled where a family has one palette.
- 2026-08-27 The signed-out front door — sheet, hero, an emblem sized for a phone — and the
  guest surface hides what a reader cannot use.
- 2026-08 Hashtag discovery in four phases: trending (derived from the trending feeds,
  cached hourly), each hashtag section on its own page, a bounded word cloud, and
  hashtags become joinable — local today, `fyi.forage.tagsub` tomorrow.
