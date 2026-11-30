CALENDAR CAT
============
A little ginger cat that sits on your taskbar, shows what you should be
working on, and gets grumpy when you wander off to Reddit.

Newest version and source code: https://github.com/MarcoJHB/calendar-cat

FIRST RUN
The first time it starts, the cat walks you through a quick 6-step tour,
then asks how you want to tell it what you're working on: your Google
Calendar, or tasks you type in yourself. You can skip the tour, and see it
again any time with right-click > "Show the tutorial again".

TYPING YOUR TASKS
- Type what you're working on and how long it should take (45, 45m, 1h30,
  1:30 or the quick buttons), then press Start or Enter.
- The sign shows the task, a progress bar and the time left. In the last
  5 minutes it pulses. When time's up it meows and offers "+10 min" or "Done".
- Start a new task with the "New task" button, by double-clicking the cat,
  or from the right-click menu. The timer keeps going if you restart your PC.

USING YOUR GOOGLE CALENDAR
1. Open Google Calendar in your browser, click the gear icon, then Settings.
2. On the left, under "Settings for my calendars", click your calendar.
3. Scroll to "Integrate calendar" and copy "Secret address in iCal format".
4. Paste it into the cat's sign and click Save.
Treat that link like a password, because anyone who has it can see your
calendar. It's only saved on your PC. If it ever leaks, you can reset it on
the same Google page. To change it later, right-click the cat >
"Change Google Calendar link".

The sign shows the block you're in, its time, a progress bar and how long is
left. Between blocks it shows "Break time" and what's next. After your last
block the cat goes to sleep. It checks your calendar every 5 minutes and
skips all-day events.

Name events like "✂️ EDIT · My video" and the sign uses that block's colour.
The types are RESEARCH, SCRIPT, GAMEPLAY, VOICEOVER, EDIT, PUBLISH and IDEAS.

Switch between typed tasks and the calendar any time with right-click >
"Where my tasks come from".

DISTRACTING SITES
The cat gets grumpy on the sites in your list. Change it with right-click >
"Distracting sites". The list starts with these two, and you can delete
either one:
  reddit.com                       Reddit, including old.reddit.com
  studio.youtube.com/*/analytics   YouTube Studio Analytics
Add more with the quick buttons (a tick means it's already on your list) or
type one site per line:
  facebook.com        any page on Facebook, including m.facebook.com
  facebook            facebook.com, facebook.fr and so on
  youtube.com/shorts  only that part of a site
  *.fandom.com        * is a wildcard
Clear the list and the cat never gets grumpy. It reads the address bar in
Chrome, Edge and Brave, and uses the tab title in other browsers.

STAYING OUT OF THE WAY
- When anything is full screen (a game, a video, F11 in the browser), the
  cat hides and comes back afterwards. A normal maximised window doesn't
  count, unless your taskbar is set to auto-hide.
- Clicks on the empty space around the cat go straight through.
- Drag the cat to move it. Drag it near the taskbar and it snaps on with a
  little hop. Pull it up to unstick it.

SOUNDS
Real cat recordings (credits in SOUND-CREDITS.txt).
- When a task or calendar block ends, a soft meow.
- On YouTube Analytics, two demanding meows.
- On Reddit and your own sites, a hiss and an angry meow.
- When you click "Done" on a task, a happy purr-meow.
Angry sounds repeat at most every 20 seconds.

TRAY ICON
The cat's head sits in the tray by the clock. It may start in the ^
overflow, so drag it onto the taskbar to keep it visible.
- Left-click it to hide or show the cat.
- Right-click it for the menu.

THE MENU (right-click the cat, the sign or the tray icon)
- New task / Finish this task (typed tasks)
- Refresh now / Change Google Calendar link (calendar)
- Where my tasks come from
- Hide the sign
- Show the tutorial again
- Snap to the taskbar
- Move back to the corner
- Hide when anything is full screen
- Distracting sites
- Meow sound
- Start with Windows
- Quit Calendar Cat

PRIVACY
Everything stays on your PC. A small hidden PowerShell helper checks which
window is in front once a second, and nothing is sent anywhere. The only
thing the cat downloads is your own calendar, if you give it a link.

UPDATING AND UNINSTALLING
To update, run a newer "Calendar Cat Setup.exe". It replaces the old version
and keeps your settings. To uninstall, go to Settings > Apps > Installed
apps > Calendar Cat > Uninstall.
