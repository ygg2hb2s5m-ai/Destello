// UI strings. English is built in and is the source; every other language is a pack in lang/<code>.json with the
// same keys (missing keys fall back to English), loaded only when that language is used.
// {name} placeholders are filled by t(key, {name}). A value with "|" holds plural forms picked by {n}.
export const EN = {
  // header, search, the two questions on the home screen
  'lede': 'Step-by-step camera settings for your {phone}', 'search': 'Search recipes', 'search.short': 'Search', 'search.ph': 'Search: sunset, dog, birthday…',
  'q.what': 'What are you shooting?', 'c.special': 'Made for my iPhone', 'q.when': 'When?', 'now': 'Now', 'clear': 'Clear',
  'tab.recipes': 'Recipes', 'tab.saved': 'Saved', 'tab.settings': 'Settings', 'nav': 'Sections', 'skip': 'Skip to the recipes', 'filters': 'Filters',
  'count': '{n} recipe|{n} recipes', 'fine': 'Checked against Apple\'s iOS 27 Camera pages and reviews, October 2026. Values are starting points.',
  'version': 'Version {v}.', 'about.privacy': 'Privacy Policy', 'about.help': 'Help and contact', 'about.sources': 'Where the settings come from',
  'set.phone': 'My iPhone', 'set.text': 'Text Size', 'text.about': 'Drag the slider until this text is easy to read.', 'text.larger': 'Larger Accessibility Sizes', 'text.bold': 'Bold Text',
  'set.look': 'Appearance', 'set.about': 'About', 'set.lang': 'Language', 'lang.auto': 'Automatic', 'look.system': 'System', 'look.light': 'Light', 'look.dark': 'Dark',
  'phone.title': 'Which iPhone do you have?', 'phone.hint': 'Not sure? Open Settings › General › About and look at Model Name.',
  'phone.why': 'Every recipe adjusts to this iPhone.',
  'phone.other': 'Not in the list? Choose iPhone 16e if yours has one camera on the back, iPhone 15 if it has two, iPhone 15 Pro if it has three.',
  'phone.assumed': 'Steps are for {dev} until you choose your iPhone.', 'phone.pick': 'Choose',
  'phone.auto': 'Automatic · {phone}', 'phone.all': 'Show all models', 'phone.not': 'Steps are for {dev}, not this iPhone.',
  // tags: subjects and times are the home screen's choices; the rest are found by search
  'c.people': 'People', 'c.kids': 'Kids', 'c.pets': 'Pets', 'c.landscape': 'Landscapes', 'c.street': 'Street', 'c.architecture': 'Buildings', 'c.food': 'Food', 'c.product': 'Product', 'c.detail': 'Close-ups', 'c.sky': 'Sky & sunsets', 'c.action': 'Sports & action', 'c.events': 'Parties & events', 'c.interiors': 'Interiors',
  'c.day': 'Daytime', 'c.golden': 'Sunrise & sunset', 'c.blue': 'Dusk & dawn', 'c.night': 'Night',
  'c.backlight': 'Backlight', 'c.hardsun': 'Hard sun', 'c.soft': 'Soft', 'c.lowlight': 'Low light', 'c.artificial': 'Artificial', 'c.neon': 'Neon',
  'c.photo': 'Photo', 'c.video': 'Video',
  'c.city': 'City', 'c.coast': 'Coast', 'c.mountain': 'Mountain', 'c.forest': 'Forest', 'c.desert': 'Desert', 'c.snowfield': 'Snowfield', 'c.indoor': 'Indoor',
  'c.clear': 'Clear', 'c.cloudy': 'Cloudy', 'c.rain': 'Rain', 'c.fog': 'Fog', 'c.snow': 'Snow', 'c.modern': 'Modern', 'c.retro': 'Retro',
  // everyday words that find a tag in search (not shown; a translation lists the words people would type)
  'kw.people': 'person portrait face family friends couple selfie group grandma grandpa grandmother grandfather grandparents granny nana mom mum dad mother father parents headshot profile team crowd mirror', 'kw.kids': 'child children baby toddler grandchild grandchildren grandson granddaughter son daughter birthday family newborn toys grandkids grandkid',
  'kw.pets': 'pet dog puppy cat kitten animal horse rabbit kitty doggy doggo bunny hamster', 'kw.food': 'meal dinner lunch breakfast restaurant dish plate cake dessert coffee drink pizza wine cocktail fruit vegetables picnic',
  'kw.landscape': 'nature view scenery garden park trip travel holiday vacation hike lake sea beach autumn fall summer river camping hiking', 'kw.sky': 'sunset sunrise stars moon fireworks aurora clouds rainbow eclipse milky galaxy astrophotography astro',
  'kw.events': 'party wedding birthday concert festival celebration christmas halloween anniversary dance theater theatre bday xmas year eve nye thanksgiving easter diwali hanukkah chanukah eid ramadan holi carnival graduation prom engagement christening baptism communion mitzvah shower reunion', 'kw.action': 'sport sports game match football soccer basketball tennis running race fast moving swimming',
  'kw.detail': 'close-up macro flower flowers insect jewelry ring small tiny butterfly plant plants sunflower tulip tulips blossom', 'kw.street': 'city town walk market shopping', 'kw.architecture': 'building house church bridge tower skyline',
  'kw.interiors': 'room home house apartment kitchen bedroom living', 'kw.product': 'sell selling shop item object things marketplace',
  'kw.day': 'morning afternoon noon daylight sunny', 'kw.golden': 'sunset sunrise evening morning warm', 'kw.blue': 'twilight dusk dawn evening', 'kw.night': 'dark evening lights lantern',
  'kw.retro': 'vintage film old analog nostalgic aesthetic', 'kw.video': 'movie clip record recording', 'kw.snow': 'winter ice frost frozen ski skiing snowman', 'kw.coast': 'ocean seaside shore waves surf harbour harbor beach sea coastal seashore boardwalk pier', 'kw.indoor': 'indoors inside home house room living bedroom kitchen apartment flat lounge dining nursery', 'kw.tele': 'telephoto tele', 'kw.wide': 'ultra wide ultrawide wide-angle', 'kw.skip': 'photo photos photograph photographs photographing photography photographer picture pictures pic pics shot shots shoot shooting take taking snap how best good great nice way ways idea ideas tip tips setting settings camera iphone the and with for from into some get make making want mode modes over look looks vibe vibes one two three four five',
  'kw.m.Portrait': 'portrait blur blurry background bokeh aperture f-stop', 'kw.m.Video': 'video movie clip film', 'kw.m.Cinematic': 'cinematic movie film focus',
  'kw.m.Slo-mo': 'slow motion slowmo slo-mo', 'kw.m.Time-lapse': 'timelapse time lapse fast forward', 'kw.m.Pano': 'panorama panoramic wide', 'kw.m.Selfie': 'selfie front camera',
  'empty.saved': 'Nothing saved yet. Open a recipe and tap Save, or tap New recipe to make your own.',
  'search.near': 'Nothing matches exactly. These come close:', 'search.close': 'These come close:',
  'empty.all': 'No recipe matches. Check the spelling, or try a simpler word like family, garden or birthday.',
  'empty.choice': 'No recipe matches these choices. Tap Clear to see them all.',
  'empty.special': 'None of the recipes made for your iPhone fits this choice.', 'empty.choiceOne': 'No recipe fits {what} with what you chose.',
  // Now: one sentence about the light ("about" when the place is a guess)
  'now.day': 'It’s daytime. Sunset light starts at {t}.',
  'now.night': 'It’s night. Dawn starts at {t}.', 'now.sunrise': 'It’s sunrise light until {t}.', 'now.sunset': 'It’s sunset light until {t}.', 'now.dawn': 'It’s dawn until {t}.', 'now.dusk': 'It’s dusk until {t}.', 'now.about': 'about {t}',
  // modes and values
  'm.Photo': 'Photo', 'm.Portrait': 'Portrait', 'm.Video': 'Video', 'm.Cinematic': 'Cinematic', 'm.Slo-mo': 'Slo-mo', 'm.Time-lapse': 'Time-lapse', 'm.Pano': 'Pano', 'm.Selfie': 'Selfie', 'mine.tag': 'Mine',
  'v.off': 'Off', 'v.on': 'On', 'v.auto': 'Auto', 'v.max': 'Max', 'saved.aria': 'Saved',
  'mix.standard': 'Standard', 'mix.inframe': 'In-Frame', 'mix.studio': 'Studio', 'mix.cinematic': 'Cinematic',
  'wb.auto': 'AWB (auto)', 'wb.tungsten': 'Tungsten', 'wb.fluorescent': 'Fluorescent', 'wb.daylight': 'Daylight', 'wb.cloudy': 'Cloudy', 'wb.shade': 'Shadow',
  'tex.none': 'Standard', 'tex.soft': 'Soft Skin', 'tex.glow': 'Glow', 'tex.film': 'Film',
  // Photographic Styles and Portrait Lighting, as the Camera app names them
  's.Standard': 'Standard', 's.Amber': 'Amber', 's.Gold': 'Gold', 's.Rose Gold': 'Rose Gold', 's.Neutral': 'Neutral', 's.Cool Rose': 'Cool Rose', 's.Bright': 'Bright', 's.Vibrant': 'Vibrant', 's.Natural': 'Natural', 's.Luminous': 'Luminous', 's.Dramatic': 'Dramatic', 's.Quiet': 'Quiet', 's.Cozy': 'Cozy', 's.Ethereal': 'Ethereal', 's.Muted B&W': 'Muted B&W', 's.Stark B&W': 'Stark B&W', 's.Rich Contrast': 'Rich Contrast', 's.Warm': 'Warm', 's.Cool': 'Cool',
  'pl.Natural': 'Natural Light', 'pl.Studio': 'Studio Light', 'pl.Contour': 'Contour Light', 'pl.Stage': 'Stage Light', 'pl.Stage Mono': 'Stage Light Mono', 'pl.High-Key Mono': 'High-Key Light Mono',
  // notes for the chosen phone
  'n.noCenterStage': '{dev} has no Center Stage front camera. Hold the phone farther away, or put it on a surface and use the rear camera with the 10 s timer.',
  'n.noLens': '{dev} has no {want} lens. Use {lens} and {how}.',
  'n.closer': 'step closer or crop later',
  'n.back': 'step back to fit more in, if you can',
  'n.noRaw': 'ProRAW is on Pro models only, so this uses HEIF Max (48 MP).',
  'n.noMacro': 'Macro needs an Ultra Wide camera, which {dev} does not have. Shoot at 2x from a little farther away and crop.', 'n.noMacroAF': 'The Ultra Wide camera on {dev} can’t focus up close, so there’s no macro. Shoot at 2x from a little farther away and crop.', 'n.lens12': 'On {dev}, {lens} saves 12 MP photos, so 48 MP is not offered there.',
  'n.noAction': '{dev} has no Action mode. Record 4K 60 fps and hold the phone with both hands.',
  'n.no120': '{dev} records 4K at up to 60 fps, so this uses 4K 60 fps.',
  'n.crop12': '2x and 8x are crops saved at 12 MP, so 48 MP is not offered there.',
  'n.noRaw12': 'ProRAW is on Pro models only, so this saves a normal 24 MP photo.', 'n.noRawAt12': 'ProRAW is on Pro models only, so this saves a normal 12 MP photo.',
  'n.crop35': 'For the {mm} mm look, crop the photo a little in Photos.',
  'n.cineIf': 'If your Camera app has no Cinematic mode, record Video at 4K · 30 fps instead.',
  'n.slo120': 'If {dev} offers only 120 fps for Slo-mo, use that.',
  'n.noPro1': '{what}: only on iPhone 18 Pro. {dev} sets this automatically.',
  'n.noTex': 'Texture is only on iPhone 18 Pro and iPhone Duo, so photos on {dev} come out without it.',
  'n.oldStyle': '{dev} has the earlier Photographic Styles, which can’t make this exact look. The steps get as close as they can.',
  'n.bw': 'For black and white, shoot in color, then in Photos tap Edit › Filters and pick Mono or Noir.',
  'n.12mp': '48 MP is not available with {why}, so the camera saves this shot at a lower resolution.',
  'n.nightMode': 'Night mode',
  'n.flash': 'flash',
  'n.macro': 'macro',
  'n.and': ' and ',
  'n.live24': 'Live Photos save at up to 24 MP. Turn Live off for a full 48 MP.',
  'n.nightPortrait': 'Portrait mode on {dev} has no Night mode. In dim light, use Photo with Night mode or add a lamp.',
  'n.ppl': 'Portrait mode on {dev} works with people only, so this uses Photo at 2x. Leave space behind what you’re photographing for a softer background.',
  'n.noCine': '{dev} has no Cinematic mode, so this records normal video at {v}. For background blur, use Portrait mode for stills instead.',
  'n.cineMax': 'Cinematic mode on {dev} records up to {v}, so this uses {v}.',
  'n.noSlo4k': '{dev} has no 4K Slo-mo, so this records 1080p at 240 fps.',
  'n.noDual': '{dev} has no Dual Capture, so this records the rear camera only.',
  'n.noFold': '{dev} has no outer display, so it can’t show you the frame while the back cameras face you. Follow the steps, rest the phone on something, choose 10 s instead of 3 s in the Timer step and step into the frame, or just use the front camera.',
  // how-to steps: one action each. "Before you start" holds the Settings-app switches you set once.
  'setup': 'Before you start: do this once in the Settings app',
  'su.raw48': 'Settings › Camera › Formats: turn on ProRAW & Resolution Control, and set Pro Default to ProRAW Max.',
  'su.raw12': 'Settings › Camera › Formats: turn on ProRAW & Resolution Control, and set Pro Default to ProRAW 12 MP.',
  'su.heifPro': 'Settings › Camera › Formats: turn on ProRAW & Resolution Control, and set Pro Default to HEIF Max.',
  'su.heif': 'Settings › Camera › Formats: turn on Resolution Control.',
  'st.lenses': 'Settings › Camera › Fusion Camera › Additional Lenses: turn on 28 mm and 35 mm (with Photo Mode at 24 MP).', 'st.lensesMain': 'Settings › Camera › Main Camera › Additional Lenses: turn on 28 mm and 35 mm (with Photo Mode at 24 MP).', 'st.grid': 'Settings › Camera: turn on Grid and Level.', 'st.stab': 'Settings › Camera › Record Video: turn on Enhanced Stabilization (it crops in slightly).',
  'st.openSelfie': 'Open Camera in Photo and switch to the front camera.',
  'st.openSelfieDuo': 'Close your iPhone Duo and, on the outer display, open Camera, choose Photo and switch to the front camera.',
  'st.flip': 'Open your iPhone Duo and turn it around so the back cameras face you, then tap Outer Display Options and move the camera view to the outer display.',
  'st.open': 'Open Camera and choose {mode}.', 'st.centerStage': 'In the front camera view, tap the Center Stage button and turn on Auto Zoom and Auto Rotate.',
  'st.tap2': 'Tap {lens}.', 'st.tapCycle2': 'Tap 1x until it shows {lens}.',
  'st.macro': 'Move within a few centimeters. If the flower icon appears, keep it on.',
  'st.rawOn': 'At the top of the screen, tap HEIC (or JPEG), then tap RAW. If you can’t find it, do the switch in “Before you start” first.',
  'st.heifOn': 'At the top of the screen, tap HEIC (or JPEG), then choose 48 MP (HEIF Max). If you can’t find it, do the switch in “Before you start” first.',
  'st.depth': 'Tap Depth (or Aperture) and drag the slider below the frame to {f}.', 'st.light': 'Drag the Portrait Lighting dial above the shutter to {light}.',
  'st.tl': 'Rest the phone on something steady. In low light, Time-lapse uses Night mode by itself.', 'st.action': 'Tap Action to turn on Action mode. It records up to 2.8K at 60 fps.', 'st.video': 'At the top of the screen, tap the numbers until they read {v}.',
  'st.ctlOpen': 'Tap the six dots at the bottom right (top right on iOS 26) to open Camera Controls.', 'st.ctlOpenDuo': 'Tap the six dots to open Camera Controls.',
  'st.styleIn': 'Tap Styles and choose {style}.',
  'st.pad': 'Tap Customize if it’s there, then drag your finger on the square pad until it reads Tone {t} and Color {c}.', 'st.padTone': 'Tap Customize if it’s there, then drag your finger on the square pad until it reads Tone {t}.', 'st.padColor': 'Tap Customize if it’s there, then drag your finger on the square pad until it reads Color {c}.', 'st.palette': 'Drag the Palette slider under the pad to {p}.',
  'st.apIn': 'Tap Lens Aperture and choose {f}.', 'st.shIn': 'Tap Shutter Speed and set {v}.', 'st.wbIn': 'Tap White Balance and choose {v}.',
  'st.evSet': 'Tap Exposure and drag the slider to {v}.', 'st.timerSet': 'Tap Timer and choose {v}.',
  'st.flashOn': 'Tap Flash and choose On.', 'st.flashOff': 'Tap Flash and choose Off.',
  'st.liveOn': 'Tap Live and choose On.', 'st.liveOff': 'Tap Live and choose Off.', 'st.ratio': 'Tap Aspect and choose {v}.',
  'st.nightMax': 'When the yellow moon (Night mode) appears at the top, tap it and drag the slider to Max. Keep the phone still.', 'st.nightOff': 'If a yellow moon (Night mode) appears at the top, tap it and drag the slider to Off.', 'st.tex': 'In Styles, tap Customize and set Texture to {v}.', 'st.dual': 'Tap Dual Capture to turn it on; your own face appears in a small window over the view.', 'st.lock': 'Touch and hold the person or thing you’re photographing until AE/AF LOCK appears, so focus and brightness stay put.', 'st.burst': 'Drag the shutter button to the left and hold it to shoot a burst.', 'st.cineFocus': 'While recording, tap a face to move focus to it, and tap it again to lock focus on it, so it follows them. You can change focus later in Photos › Edit.', 'st.pano': 'Press the shutter and turn slowly, keeping the arrow on the line. Tap the shutter again to finish.', 'st.sloTrim': 'In Photos, tap Edit and drag the vertical bars under the video to choose where the slow part starts and ends.', 'st.mix': 'After recording, open the video in Photos, tap Edit › Audio Mix and choose {v} (needs the Spatial Audio recording format, the default in Settings › Camera › Record Sound).',
  'st.after': 'Afterwards, set Styles back to Standard, so your next photos look normal.', 'st.afterPro': 'Afterwards, set Styles and Texture back to Standard and White Balance to Auto, so your next photos look normal.', 'st.afterTex': 'Afterwards, set Styles and Texture back to Standard, so your next photos look normal.', 'st.afterWb': 'Afterwards, set Styles back to Standard and White Balance to Auto, so your next photos look normal.',
  // "Why?" under a step: one plain sentence
  'why': 'Why?',
  'why.wide': 'The wider lens fits more in: big views, rooms and groups.',
  'why.selfieDuo': 'Closed, the front camera is the 12 MP Center Stage camera on the outer display. Open, the front camera is the small one under the inner display, made for FaceTime calls.',
  'why.tele': 'Zooming in brings your subject closer and makes the background look bigger and softer.',
  'why.ev': 'Exposure makes the whole photo brighter (+) or darker (−). A little darker keeps bright skies and lights from turning white.',
  'why.evUp': 'Exposure makes the whole photo brighter (+) or darker (−). A little brighter keeps snow, fog and pale scenes white instead of gray.',
  'why.timer': 'The timer waits a few seconds after you tap, so the phone has stopped shaking when the photo is taken.',
  'why.flashOn': 'The flash lights up faces in front of you and gives a bright, crisp snapshot look.',
  'why.flashOff': 'Otherwise the flash may fire by itself and flatten the light and the mood.',
  'why.live': 'A Live Photo records a moment before and after. In Photos you can turn it into a smooth long exposure.',
  'why.liveOff': 'Live Photos save at up to 24 MP; with Live off you get the full 48 MP.',
  'why.night': 'Night mode collects light for longer. Max uses the longest time, so rest the phone on something steady.',
  'why.style': 'A Photographic Style sets the colors and mood of your photos as you take them.',
  'why.raw': 'RAW keeps the most detail and color for editing later. The files are much bigger.',
  'why.max': 'HEIF Max saves 48 megapixels: extra detail for big prints and for cropping later.',
  'why.macro': 'Macro lets the camera focus just a few centimeters away.',
  'why.depth': 'A lower number blurs the background more; a higher number keeps more of it sharp.',
  'why.act': 'Action mode keeps very shaky video smooth, as if the phone were on a stabilizer.',
  'why.lock': 'The lock stops focus and brightness from changing while you wait for the right moment.',
  'why.burst': 'A burst takes many photos per second, so you can keep the sharpest one.',
  // recipe sheet
  'sheet.on': 'On {dev}', 'sheet.how': 'How to set it', 'sheet.done': '· {n} of {total} done', 'sheet.start': 'Do each step in the Camera app, then check it off here.', 'sheet.ready': 'All set: you’re ready to shoot.', 'sheet.tips': 'Tips', 'close': 'Close',
  'save': 'Save', 'saved': 'Saved', 'edit': 'Edit', 'delete': 'Delete', 'copy': 'Make my version', 'share': 'Share', 'new': 'New recipe', 'ed.newName': 'My recipe',
  'share.copied': 'Link copied', 'deleted': 'Deleted “{name}”', 'undo': 'Undo', 'added': 'Added “{name}” to Saved.',
  // editor
  'ed.copy': 'My version', 'ed.myName': 'My {name}', 'ed.edit': 'Edit recipe', 'ed.name': 'Name', 'ed.note': 'Note', 'ed.tips': 'Tips, one per line',
  'ed.needName': 'Give the recipe a name.', 'ed.tipsLong': 'Up to 20 tips, each up to 300 characters long.', 'ed.discard': 'Discard your changes?', 'ed.discardBtn': 'Discard', 'ed.more': 'More settings',
  'ed.about': 'The Camera app’s own controls, as on your {phone}. What this mode or your phone does not have is hidden. Save turns your choices into steps.',
  'f.mode': 'Mode', 'f.zoom': 'Lens', 'f.st': 'Photographic Style', 'f.tone': 'Tone', 'f.color': 'Color', 'f.palette': 'Palette', 'f.ev': 'Exposure', 'f.timer': 'Timer', 'f.flash': 'Flash', 'f.night': 'Night mode', 'f.fmt': 'Format', 'f.ratio': 'Aspect ratio', 'f.depth': 'Portrait depth', 'f.light': 'Portrait Lighting', 'f.video': 'Video format', 'f.ap': 'Aperture', 'f.live': 'Live Photo', 'f.grid': 'Grid & Level', 'f.macro': 'Macro', 'f.act': 'Action mode', 'f.cine': 'Cinematic format', 'f.slo': 'Slo-mo format', 'f.stab': 'Enhanced Stabilization', 'f.dual': 'Dual Capture', 'f.mix': 'Audio Mix', 'f.lock': 'AE/AF lock', 'f.burst': 'Burst', 'f.sh': 'Shutter speed', 'f.wb': 'White balance', 'f.tex': 'Texture',
  'o.heif24': 'HEIF 24 MP', 'o.heif48': 'HEIF Max 48 MP', 'o.raw12': 'ProRAW 12 MP', 'o.raw48': 'ProRAW Max 48 MP', 'o.s': '{n}s',
  // updates
  'update': 'New version ready', 'reload': 'Reload',
  // Work: the day's pay counted by the second, and Pay and hours. {t} is a duration or a clock time, {v} money, {d} a
  // weekday with a time, {a} and {b} hours, all formatted in the language already.
  'tab.work': 'Work', 'w.settings': 'Pay and hours', 'w.why': 'Counts your pay by the second as the workday goes by.',
  'w.title': 'Your pay, by the second', 'w.about': 'Enter your pay and hours, and Destello counts what you earn as the day goes by.', 'w.setup': 'Set up', 'w.none': 'Not set yet', 'w.kept': 'Kept on this iPhone only. Nothing is sent anywhere.',
  'w.working': 'At work', 'w.lunch': 'Lunch break', 'w.before': 'Before work', 'w.done': 'Off work', 'w.off': 'Day off', 'w.paused': 'Counter off',
  'w.untilEnd': 'Off work in {t}', 'w.backAt': 'Back at {t}', 'w.untilStart': 'Work starts in {t}', 'w.next': 'Next workday: {d}', 'w.stoppedAt': 'Stopped at {t}',
  'w.today': 'Earned today', 'w.rate': 'Earning {v} a second', 'w.in': 'In {t}, today’s pay reaches {v}.', 'w.full': 'Today’s full pay is in: {v}.',
  'w.stop': 'Stop the counter', 'w.start': 'Start the counter',
  'w.hours': 'Today’s hours', 'w.worked': 'Worked {a} of {b}', 'w.month': 'This month so far', 'w.monthNote': 'Workdays gone by count as full days.',
  'w.hourly': 'Hourly rate', 'w.dayPay': 'A full day', 'w.monthPay': 'A full month',
  'w.g.lang': 'Language and currency', 'w.g.pay': 'Pay', 'w.g.hours': 'Hours and days',
  'w.f.cur': 'Currency', 'w.f.per': 'Kind of pay', 'w.per.hour': 'Hourly wage', 'w.per.day': 'Daily pay', 'w.per.month': 'Monthly salary', 'w.f.pay': 'Amount',
  'w.f.start': 'Work starts', 'w.f.end': 'Work ends', 'w.f.brk': 'Break starts', 'w.f.brkMin': 'Break', 'w.noBreak': 'No break', 'w.f.days': 'Workdays',
};

// The 33 languages: Claude's own display languages plus the most-spoken languages iPhones support.
// Code → name in its own language. English is built in; the others load from lang/<code>.json.
export const LANGS = {
  en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', it: 'Italiano', pt: 'Português (Brasil)', nl: 'Nederlands',
  sv: 'Svenska', pl: 'Polski', cs: 'Čeština', hu: 'Magyar', ro: 'Română', el: 'Ελληνικά', tr: 'Türkçe', ru: 'Русский',
  uk: 'Українська', id: 'Bahasa Indonesia', ms: 'Bahasa Melayu', vi: 'Tiếng Việt', th: 'ไทย', hi: 'हिन्दी', mr: 'मराठी',
  gu: 'ગુજરાતી', bn: 'বাংলা', te: 'తెలుగు', ta: 'தமிழ்', ar: 'العربية', he: 'עברית', ur: 'اردو',
  'zh-Hans': '简体中文', 'zh-Hant': '繁體中文', ja: '日本語', ko: '한국어',
};
const RTL = ['ar', 'he', 'ur'];
export const PACKS = { en: EN };
export const RECIPE_PACKS = {};
// Plural categories each pack's "|" forms follow, in order (from the pack; English: one, other).
const PLURAL = { en: ['one', 'other'] };

export let lang = 'en';
export function setLang(l) {
  lang = PACKS[l] ? l : 'en';
  const root = document.documentElement;
  root.lang = lang;
  root.dir = RTL.includes(lang) ? 'rtl' : 'ltr';
}
// Fetch a language pack once (the installed app's offline cache keeps it). Resolves false if it cannot load.
export async function loadLang(l) {
  if (PACKS[l]) return true;
  if (!LANGS[l]) return false;
  try {
    const p = await (await fetch(`lang/${l}.json`)).json();
    PACKS[l] = p.ui; RECIPE_PACKS[l] = p.recipes; PLURAL[l] = String(p.plural || 'other').split(' ');
    return true;
  } catch { return false; }
}
// Best match for the phone's languages (Settings › General › Language & Region): "es-MX" → "es",
// "zh-Hant-TW", "zh-TW" or "zh-HK" → "zh-Hant", other Chinese → "zh-Hans", old codes "iw"/"in" → "he"/"id".
const OLD = { iw: 'he', in: 'id' };
export const detectLang = (list = navigator.languages || [navigator.language || 'en']) => {
  for (const x of list) {
    const s = String(x).toLowerCase(), base = s.split('-')[0];
    if (base === 'zh') return /hant|-tw|-hk|-mo/.test(s) ? 'zh-Hant' : 'zh-Hans';
    const c = OLD[base] || base;
    if (LANGS[c]) return c;
  }
  return 'en';
};

export function t(key, vars) {
  let s = PACKS[lang]?.[key] ?? EN[key] ?? key;
  if (s.includes('|') && vars && 'n' in vars) {
    const forms = s.split('|'), cats = PACKS[lang]?.[key] ? PLURAL[lang] : PLURAL.en;
    s = forms[cats.indexOf(new Intl.PluralRules(PACKS[lang]?.[key] ? lang : 'en').select(vars.n))] ?? forms.at(-1);
  }
  // Right to left, values with digits (+0.3, f/1.8, 4K · 30 fps, iPhone 17e) stay in their own left-to-right order,
  // and any other inserted text (a recipe name in Latin letters) keeps its own direction and its punctuation.
  const iso = RTL.includes(lang);
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, !iso || !/[\p{L}\p{N}]/u.test(v) ? v : /\d/.test(v) && !/[\u0590-\u08ff]/.test(v) ? `\u2066${v}\u2069` : `\u2068${v}\u2069`);
  // A number never ends a line apart from its unit (1/30 s, 24 MP, 28 mm, 30 fps, 7:58 PM).
  return rtlUnits(glue(s.replace(/(\d) (?=(?:s|MP|mm|fps|cm|%|AM|PM)(?![\p{L}]))/gu, '$1\u00a0').replace(/(\w) · (?=\w)/g, '$1\u00a0· ')));
}
// A Hebrew prefix written against a name or number (ל-iPhone, ב-2x) never ends a line apart from it: browsers
// break after the hyphen, so a word joiner follows it.
function glue(s) { return lang === 'he' ? s.replace(/([\u05d0-\u05ea])-(?=[^\s-])/g, '$1-\u2060') : s; }
// Localised name, note and tips for a built-in recipe (user recipes stay as written); numbers keep their units.
const units = (x) => rtlUnits(glue(x.replace(/(\d) (?=(?:s|MP|mm|fps|cm|%)(?![\p{L}]))/gu, '$1\u00a0')));
// Right to left, a number with its Latin unit reads left to right as one (24 MP, 30 fps, 35 mm), not unit first.
function rtlUnits(s) { return RTL.includes(lang) ? s.replace(/\d[\d.,:/]*\u00a0(?:s|MP|mm|fps|cm)(?![\p{L}])/gu, (m) => `\u2066${m}\u2069`) : s; }
const trCache = new Map();
export const tr = (r) => {
  if (r.mine) return r;
  const key = lang + ' ' + r.id;
  if (!trCache.has(key)) { const p = RECIPE_PACKS[lang]?.[r.id] || [r.name, r.note, r.tips]; trCache.set(key, { ...r, name: units(p[0]), note: units(p[1]), tips: p[2].map(units), words: p[3] || '' }); }
  return trCache.get(key);
};
