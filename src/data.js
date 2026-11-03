// Destello data: filter taxonomy, device capability profiles, recipes.
// Pure data; app.js adapts each recipe to the selected device at render time.

// [key, chip keys]; labels come from the language packs (g.* and c.*)
// Only subject and time are choices on Home (What and When); the other groups count in search. Keys are unique across groups.
export const GROUPS = [
  ['subject', ['landscape', 'people', 'street', 'architecture', 'sky', 'action', 'detail', 'events', 'interiors', 'kids', 'pets', 'food', 'product']],
  ['time', ['day', 'golden', 'blue', 'night']],
  ['place', ['city', 'coast', 'indoor', 'mountain', 'forest', 'snowfield', 'desert']],
  ['light', ['soft', 'lowlight', 'hardsun', 'backlight', 'artificial', 'neon']],
  ['weather', ['clear', 'cloudy', 'rain', 'fog', 'snow']],
  ['type', ['photo', 'video']],
  ['look', ['modern', 'retro']],
];
export const VIDEO_MODES = ['Video', 'Cinematic', 'Slo-mo', 'Time-lapse'];

// Photographic Styles: Standard, then undertones (Bright is new with the iPhone 17 family), then moods.
// Earlier-generation Photographic Styles (iPhone 17e): five presets with Tone and Warmth, chosen
// before shooting. Each newer style maps to the closest one; black and white has no preset.
export const OLD_STYLES = { Standard: 'Standard', Amber: 'Warm', Gold: 'Warm', 'Rose Gold': 'Warm', Neutral: 'Standard',
  'Cool Rose': 'Cool', Bright: 'Vibrant', Vibrant: 'Vibrant', Natural: 'Standard', Luminous: 'Standard', Dramatic: 'Rich Contrast',
  Quiet: 'Standard', Cozy: 'Warm', Ethereal: 'Cool', 'Muted B&W': 'Standard', 'Stark B&W': 'Rich Contrast' };
export const STYLES = ['Standard', 'Amber', 'Gold', 'Rose Gold', 'Neutral', 'Cool Rose', 'Bright', 'Vibrant', 'Natural', 'Luminous', 'Dramatic', 'Quiet', 'Cozy', 'Ethereal', 'Muted B&W', 'Stark B&W'];

// Tone in a style's [name, tone, color, palette]: up (+) lifts the shadows and softens contrast, down (−) deepens them and
// adds contrast (Apple's Styles pad; checked by the photographic review of November 2026), so soft, faded looks take +,
// deep blacks and high contrast take −.
// Device capabilities (checked against Apple spec pages and reviews, October 2026, iOS 27):
// zoom: lens buttons, as Pro-model multipliers (1.2 = 28 mm, 1.5 = 35 mm, from Additional Lenses);
// lab: button label where it differs (iPhone Air and Duo: 1.1x, 1.4x); main: 1x focal length (mm, 35mm equiv.)
// x35: no 28/35 mm options on this model (Apple lists them for the Pro models, the Air and the Duo), so the app says to crop
// mcam: Settings names the camera Main Camera (iPhone 15 Pro models), not Fusion Camera
// pz: set on a model whose Portrait mode offers 1x only (none at present; reviews show 2x Portrait on 17e and Air)
// oldStyles: earlier-generation Photographic Styles (no undertones, moods or Palette)
// raw ProRAW · macro Ultra Wide macro · v120 4K 120 fps video · slo4k 4K 120 fps Slo-mo
// cine: Cinematic mode, max format ('4K30' | '4K60'; absent = no Cinematic mode) · dual Dual Capture
// np: Night mode works in Portrait mode (Apple lists the 12 Pro to 16 Pro models; the 17 Pro and 18 Pro models, which keep
// the LiDAR scanner, no longer offer it: Apple's Night mode page for iOS 26 and 27, MacRumors, December 2025)
// mp12: the 12 MP cameras' lens buttons (Ultra Wide, telephoto), so 48 MP is not offered there; the 2x and 8x crops are 12 MP on
// every model and app.js treats them so without a flag · sources for every flag: tools/sources.json → docs/SOURCES.md · macro48: macro at 48 MP (a 48 MP Ultra Wide: 16 Pro,
// 17 and the 17 and 18 Pro models, whose spec pages list "48MP macro photography")
// ppl: Portrait mode works with people only (no pets or things) · nomix: no Audio Mix (it came with the iPhone 16)
// cs Center Stage front camera · act Action mode · ap variable aperture · man Pro controls (shutter, white balance) · tex Texture
// fold: a foldable, whose Camera controls move with the way it is held
const PRO = { zoom: [0.5, 1, 1.2, 1.5, 2, 4, 8], main: 24, raw: 1, macro: 1, macro48: 1, v120: 1, slo4k: 1, cine: '4K30', dual: 1, cs: 1, act: 1 };
const PRO18 = { ...PRO, cine: '4K60', ap: [1.48, 1.8, 2.8, 4], man: 1, tex: 1 };

// Hardware identifiers (utsname.machine) of the phones above, for the App Store app, which reads the model
// itself, so it is recognised (Automatic) and the first question is skipped (checked against AppleDB, DeviceKit and
// Xcode 27.1, October 2026).
// The iPhone 18 Pro Max has two: 19,3 is the US model, 19,7 the rest of the world (a different modem, same cameras).
// A phone that is not here (an iPhone 14, next year's models) is asked for as before.
export const MODELS = {
  'iPhone15,4': '15', 'iPhone15,5': '15pl', 'iPhone16,1': '15p', 'iPhone16,2': '15pm',
  'iPhone17,5': '16e', 'iPhone17,3': '16', 'iPhone17,4': '16pl', 'iPhone17,1': '16p', 'iPhone17,2': '16pm',
  'iPhone18,5': '17e', 'iPhone18,3': '17', 'iPhone18,4': 'air', 'iPhone18,1': '17p', 'iPhone18,2': '17pm',
  'iPhone19,2': '18p', 'iPhone19,3': '18pm', 'iPhone19,7': '18pm',
  'iPhone19,4': 'duo', // the iPhone Duo: its one identifier for all four model numbers (Xcode 27.1, AppleDB, The Apple Wiki)
};

// What a web page can tell by itself: its screen, in points, short side x long side @ scale (App Store Connect's
// screenshot pixels / scale, checked against Playwright's and Chrome's device lists, October 2026). A size only one
// model has (the Air, the Duo) is that model; a shared one narrows the question to the models that have it. 'old'
// stands for the iPhones older than the list (the 12, 13 and 14 share 390x844), offered as the three that
// phone.other names (OLDER: one, two, three cameras on the back). On the Duo WebKit reports the outer display's size
// (466x678) in every pose, open or closed, as measured on the phone; the inner display's 669x951 is kept should a
// browser ever report it. The sizes Display Zoom and Safari's fingerprinting protection report (320x568, 375x667,
// 414x896, 320x693 and 375x812 at 3x) are left out on purpose: those phones are asked as before.
export const SCREENS = {
  '420x912@3': ['air'], '466x678@3': ['duo'], '669x951@3': ['duo'],
  '402x874@3': ['16p', '17', '17p', '18p'],
  '440x956@3': ['16pm', '17pm', '18pm'],
  '393x852@3': ['15', '15p', '16'], // and the 14 Pro
  '430x932@3': ['15pl', '15pm', '16pl'], // and the 14 Pro Max
  '390x844@3': ['16e', '17e', 'old'], // and the 12, 12 Pro, 13, 13 Pro and 14
  '375x667@2': ['old'], '320x568@2': ['old'], '414x896@2': ['old'], '375x812@2': ['old'], '428x926@3': ['old'], // SE, 11, 12 to 14 Pro Max and Plus
};
export const OLDER = ['16e', '15', '15p'];

// The order a recipe list starts in, before any choice or search: the everyday subjects most people come for
// (a portrait, the pet, a birthday, grandparents with the grandchildren, food, a sunset), then every other recipe.
export const EVERYDAY = [
  'golden-portrait', 'pet-portrait', 'birthday-candles', 'two-generations', 'group-selfie', 'restaurant-plate',
  'sunset-silhouette', 'playground-burst', 'garden-flowers', 'cat-by-the-window', 'cafe-table', 'night-street',
  'starry-sky', 'window-portrait', 'dog-run', 'fireworks', 'everyone-at-the-table', 'napping-pet', '70s-sunset', 'silky-water',
];

// The iPhone 15 and 16 models (checked against Apple's spec pages and model lists, DeviceKit and AppleDB, October
// 2026): the 15 Pro models have 28 and 35 mm too, under Settings › Camera › Main Camera (Apple's Customize the Main
// camera lens).
const P15 = { main: 24, mcam: 1, oldStyles: 1, raw: 1, macro: 1, np: 1, cine: '4K30', act: 1, nomix: 1 };
const P16 = { zoom: [0.5, 1, 1.2, 1.5, 2, 5], main: 24, raw: 1, macro: 1, macro48: 1, np: 1, v120: 1, slo4k: 1, cine: '4K30', act: 1, mp12: [5] };
export const DEVICES = [
  { id: '15', name: 'iPhone 15', zoom: [0.5, 1, 2], main: 26, x35: 1, oldStyles: 1, cine: '4K30', act: 1, mp12: [0.5], nomix: 1 },
  { id: '15pl', name: 'iPhone 15 Plus', zoom: [0.5, 1, 2], main: 26, x35: 1, oldStyles: 1, cine: '4K30', act: 1, mp12: [0.5], nomix: 1 },
  { id: '15p', name: 'iPhone 15 Pro', zoom: [0.5, 1, 1.2, 1.5, 2, 3], mp12: [0.5, 3], ...P15 },
  { id: '15pm', name: 'iPhone 15 Pro Max', zoom: [0.5, 1, 1.2, 1.5, 2, 5], mp12: [0.5, 5], ...P15 },
  { id: '16e', name: 'iPhone 16e', zoom: [1, 2], main: 26, x35: 1, oldStyles: 1, ppl: 1 },
  { id: '16', name: 'iPhone 16', zoom: [0.5, 1, 2], main: 26, x35: 1, macro: 1, cine: '4K30', act: 1, mp12: [0.5] },
  { id: '16pl', name: 'iPhone 16 Plus', zoom: [0.5, 1, 2], main: 26, x35: 1, macro: 1, cine: '4K30', act: 1, mp12: [0.5] },
  { id: '16p', name: 'iPhone 16 Pro', ...P16 },
  { id: '16pm', name: 'iPhone 16 Pro Max', ...P16 },
  // The iPhone 17e and Air have no Cinematic mode (Apple lists only Cinematic video stabilization).
  { id: '17e', name: 'iPhone 17e', zoom: [1, 2], main: 26, x35: 1, oldStyles: 1 },
  { id: '17', name: 'iPhone 17', zoom: [0.5, 1, 2], main: 26, x35: 1, macro: 1, macro48: 1, cine: '4K30', dual: 1, cs: 1, act: 1 },
  { id: 'air', name: 'iPhone Air', zoom: [1, 1.2, 1.5, 2], lab: { 1.2: '1.1x', 1.5: '1.4x' }, main: 26, cs: 1, act: 1, dual: 1 },
  { id: '17p', name: 'iPhone 17 Pro', ...PRO },
  { id: '17pm', name: 'iPhone 17 Pro Max', ...PRO },
  { id: '18p', name: 'iPhone 18 Pro', ...PRO18 },
  { id: '18pm', name: 'iPhone 18 Pro Max', ...PRO18 },
  // iPhone Duo, the foldable (iOS 27.1): a 48 MP Fusion Main (26 mm, ƒ/1.6) and the 18 Pro's 48 MP Fusion Ultra Wide
  // with 48 MP macro; 2x is a crop of the Main camera and there is no telephoto, ProRAW, Pro controls, variable
  // aperture or LiDAR; 4K 120 fps video and 4K Slo-mo (Main camera); Texture; a 12 MP Center Stage camera on the outer
  // display; the 28 and 35 mm options of the Main camera, labelled 1.1x and 1.4x as on the Air, and Cinematic mode at
  // 4K 60 fps (Apple's iPhone User Guide for iOS 27.1 and spec pages, read after its release, 28 October 2026). No
  // Night mode in Portrait mode (no LiDAR; Apple lists that only for the 12 Pro to 16 Pro models).
  { id: 'duo', name: 'iPhone Duo', zoom: [0.5, 1, 1.2, 1.5, 2], lab: { 1.2: '1.1x', 1.5: '1.4x' }, main: 26, macro: 1, macro48: 1, v120: 1, slo4k: 1, cine: '4K60', dual: 1, cs: 1, act: 1, tex: 1, fold: 1 },
];

// Settings: defaults, and the modes each setting applies to (the rest apply to all).
// Modes: Photo, Portrait, Video, Cinematic, Slo-mo, Time-lapse, Pano, Selfie.
export const DEF = { mode: 'Photo', zoom: 1, style: 'Standard', ev: 0, timer: 0, flash: 'off', live: 0, night: 'off', fmt: 'heif24', ratio: '4:3', grid: 0, macro: 0,
  depth: 2.8, light: 'Natural', video: '4K30', cine: '4K30', slo: '1080p240', act: 0, stab: 0, dual: 0, mix: 'standard',
  lock: 0, burst: 0, ap: '', sh: '', wb: 'auto', tex: 'none' };
const P = 'Photo Portrait Selfie', V = 'Video Cinematic';
export const FOR = {
  zoom: 'Photo Portrait Video Cinematic Slo-mo Time-lapse Pano', timer: P, ratio: 'Photo Selfie', live: 'Photo Selfie', night: 'Photo Selfie Time-lapse',
  flash: 'Photo Portrait Video Selfie', fmt: 'Photo', depth: 'Portrait Cinematic', light: 'Portrait', video: 'Video', cine: 'Cinematic', slo: 'Slo-mo',
  act: 'Video', stab: V, dual: 'Video', mix: V, lock: 'Photo Portrait Video Cinematic', burst: 'Photo',
  macro: 'Photo', ap: 'Photo Video Cinematic Pano', sh: 'Photo Video', wb: 'Photo Video Cinematic', tex: 'Photo Portrait',
};

// Full settings for a recipe: defaults filled in, only what applies to its mode.
// style becomes [name] for Standard, else [name, tone, color, palette].
export function norm(raw) {
  const s = { ...DEF, ...raw }, [n, t = 0, c = 0, p = 100] = [].concat(s.style);
  const o = { mode: s.mode, style: n === 'Standard' ? [n] : [n, t, c, p], ev: s.ev, grid: s.grid };
  for (const k in FOR) if (FOR[k].includes(s.mode)) o[k] = s[k];
  return o;
}

// Recipes: [name, note, tags, settings, ...tips]. Settings list only what differs from DEF.
// mode Photo|Portrait|Video|Cinematic|Slo-mo|Time-lapse|Pano|Selfie · zoom lens button · style name or [name, tone, color, palette?]
// ev exposure · timer 0|3|5|10 · flash off|on|auto · live 0|1 · night auto|max|off
// fmt heif24|heif48|raw12|raw48 (Photo mode only; 48 MP needs Live, flash, macro and Night mode off and a 0.5x/1x/4x lens) · ratio 4:3|16:9|1:1 · grid 0|1 · macro 1
// video 4K24..4K120 or 2.8K60 (Action mode) · act 1 Action mode · stab 1 Enhanced Stabilization · dual 1 Dual Capture
// cine Cinematic format · slo Slo-mo format · depth f-number (Portrait and Cinematic) · light Portrait Lighting
// mix standard|inframe|studio|cinematic (Audio Mix) · lock 1 AE/AF lock · burst 1
// 18 Pro only: ap aperture (Main camera: 1x, 1.2x, 1.5x, 2x), sh shutter, wb white balance, tex texture
// Wind Noise Reduction, Prioritize Faster Shooting and Lens Correction are on by default, so recipes do not set them.
const RAW = [
  ['Plain Daylight', 'True-to-life color with highlights kept in check.', 'day city coast mountain clear modern landscape hardsun',
    { style: 'Natural', ev: -0.3, night: 'auto' },
    'Tap your subject, then drag the sun icon down if the sky turns white.'],
  ['Midday Shadows', 'Deep shadows and graphic shapes at midday.', 'day city clear modern street hardsun',
    { zoom: 2, style: ['Dramatic', -30, 0], ev: -0.7, ap: 2.8 },
    'Tap the sunny side of the scene, so it looks right and the shadows go black.',
    'Wait for a person to walk into a patch of light.'],
  ['Cloudy Day', 'Even light, gentle contrast, clean skin tones.', 'day city forest cloudy modern people landscape soft',
    { style: ['Luminous', 0, 0, 80], ev: 0.3, night: 'auto' },
    'Clouds act like a giant softbox, ideal for people and greenery.',
    'Keep plain white sky out of the frame.'],
  ['Rain Reflections', 'Puddles and wet streets doubling the color.', 'day blue city rain modern street soft lowlight',
    { style: 'Vibrant', ev: -0.3, live: 1, night: 'auto' },
    'Hold the phone just above a puddle and tilt to catch the reflection.',
    'Wipe raindrops off the lens before every shot.',
    'Umbrellas give a single strong color to anchor the frame.'],
  ['In the Fog', 'Airy layers and a single dark subject.', 'day golden mountain forest coast city fog modern landscape soft',
    { zoom: 2, style: ['Ethereal', 0, 0, 70], ev: 0.7 },
    'Fog can come out gray; raise exposure until it looks white.',
    'One tree, person or lamp post is enough as a subject.'],
  ['Bright Snow', 'White snow that stays white, with texture.', 'day snowfield mountain clear snow modern landscape hardsun',
    { style: 'Natural', ev: 1, ap: 4 },
    'Snow reads gray by default; push exposure up until it is white but still textured.',
    'Cold drains the battery fast, so keep the phone in an inner pocket.'],
  ['Ski Action', 'Smooth handheld video on the move.', 'day snowfield mountain clear snow modern action hardsun',
    { mode: 'Video', zoom: 0.5, ev: 0.3, video: '2.8K60', act: 1 },
    ['act', 'Action mode needs good light; it works best on bright days.'],
    'Hold the phone with both hands close to your chest.'],
  ['Coastline Blue', 'Wide sea and sky with a level horizon.', 'day coast clear modern landscape hardsun',
    { zoom: 0.5, style: 'Vibrant', ev: -0.3, live: 1, grid: 1 },
    'Turn on Level and keep the horizon on a grid line, not the middle.',
    ['uw', 'Put rocks or sand in the foreground to give the wide lens depth.']],
  ['Golden Glow', 'A warm glowing outline, with the sun behind your subject.', 'golden city coast desert clear modern people backlight',
    { style: ['Amber', 0, 20], ev: -0.3, live: 1 },
    'Shoot toward the sun, then tap a face so it is not a silhouette.',
    'Check for lens flare streaks and wipe the lens.'],
  ['70s Sunset', 'Saturated orange skies, like faded slide film.', 'golden coast desert clear cloudy retro sky landscape backlight',
    { zoom: 2, style: ['Gold', -30, 40, 80], ev: -0.7 },
    'Keep exposure low so the sun stays a round disc and the sky a deep orange.',
    'Silhouette people, palms or boats against the sky.'],
  ['Golden Portrait', 'Soft background blur in warm evening light.', 'golden city forest coast clear modern people backlight',
    { mode: 'Portrait', zoom: 2, style: 'Rose Gold' },
    'Put the sun behind your subject for a glowing outline.',
    'You can change the blur and focus point later in Photos.',
    ['fold', 'On iPhone Duo open, tap Outer Display Options, then Duo Preview: the person sees the frame on the outer display and can fix their pose before you shoot.']],
  ['Window Portrait', 'Classic side light from a single window.', 'day indoor modern people soft',
    { mode: 'Portrait', zoom: 2, style: 'Natural', ev: -0.3, depth: 2 },
    'Turn the face about 45° toward the window.',
    'Switch off ceiling lights so colors do not mix.',
    ['fold', 'On iPhone Duo open, tap Outer Display Options, then Duo Preview: the person sees the frame on the outer display and can fix their pose before you shoot.']],
  ['Instant Square', 'Square frame, soft shadows, pastel color.', 'day golden city coast indoor clear cloudy retro people soft',
    { style: ['Rose Gold', 30, -20, 70], ev: 0.3, ratio: '1:1' },
    'Center the subject; square frames like symmetry.',
    ['styles', 'Tone +30 keeps the dark parts soft and light, like an instant print.']],
  ['Faded Film 35', 'Muted color and the classic 35 mm street view.', 'day city forest cloudy retro street soft',
    { zoom: 1.5, style: ['Quiet', 30, -20], ev: 0.3 },
    '35 mm is the classic focal length of film street photography.',
    'Shoot from waist height for candid moments.'],
  ['Disposable Flash', 'Direct flash, warm cast, 90s party snapshot.', 'night city indoor clear rain retro people events artificial lowlight',
    { style: ['Gold', 0, 20], flash: 'on' },
    'Stay within 2–3 m; the flash falls off quickly.',
    'Harsh shadows are part of the look, so stand people near a wall.'],
  ['Noir Rain', 'High-contrast black and white under streetlights.', 'night blue city rain fog retro street lowlight backlight',
    { style: ['Stark B&W', -30, 0], ev: -0.7, night: 'auto' },
    'Find a streetlight behind the rain so the drops glow.',
    'Silhouettes and umbrellas read well in monochrome.'],
  ['Blue Hour Skyline', 'City lights balanced against a deep blue sky.', 'blue city coast clear cloudy modern architecture lowlight neon',
    { ev: -0.3, timer: 3, night: 'max', fmt: 'raw12', ap: 4 },
    'Shoot 10–25 minutes after sunset, when the sky matches the lights.',
    'Rest the phone on a rail or tripod; the 3 s timer removes shake.'],
  ['Night Street', 'Handheld night shots with rich, clean blacks.', 'night city clear rain modern street lowlight neon',
    { style: ['Dramatic', -20, 0, 80], ev: -0.3, night: 'auto' },
    'Brace your elbows against your body and hold still until Night mode finishes.',
    'Lower exposure to keep neon signs from washing out.'],
  ['Neon Signs', 'Neon signs, zoomed in.', 'night city rain clear modern street neon',
    { zoom: 4, style: ['Vibrant', 0, 20], ev: -1, ratio: '16:9' },
    'Stack several signs into one frame by stepping back and zooming in.'],
  ['Starry Sky', 'Long Night mode exposure for stars.', 'night mountain desert snowfield coast clear modern sky landscape lowlight',
    { zoom: 0.5, timer: 3, night: 'max', fmt: 'raw12' },
    'Use a tripod; the longest Night mode times (up to 30 s) appear only when the phone is perfectly still.',
    'Go far from city lights and avoid nights with a bright moon.',
    'Add a foreground like a tree or rock for scale.',
    ['fold', 'No tripod? Half-fold your iPhone Duo and stand it on a wall or a rock: it holds still on its own.']],
  ['Moonlit Snow', 'Quiet blue night scenes over fresh snow.', 'night snowfield mountain clear snow modern landscape lowlight',
    { style: ['Cool Rose', 0, -20], ev: 0.3, timer: 3, night: 'max' },
    'Snow reflects moonlight, so Night mode needs less time than usual.',
    'Falling snow near the lens shows up as blur; shield it with your hand.',
    'Rest the phone on something solid; the longest Night mode times appear only when it is still.',
    ['fold', 'Half-folded, your iPhone Duo stands on its own on a wall or a car roof.']],
  ['Cozy Cabin', 'Warm lamps, candles and fairy lights indoors.', 'night indoor retro interiors artificial lowlight',
    { style: ['Cozy', 0, 20], ev: -0.3, live: 1, night: 'auto' },
    'Keep the flash off to preserve the warm light.',
    'Put a lamp or candle in the frame as the light source.'],
  ['Café Table', 'Bright, appetizing food and drinks.', 'day indoor city modern food soft',
    { zoom: 2, style: 'Luminous', ev: 0.3 },
    'Sit by a window and shoot with the light coming from the side.',
    '2x from above avoids the bent edges of the wide lens.',
    ['macro', 'Move closer for latte art; Macro kicks in on supported phones.']],
  ['Concert Lights', 'Sharp performers under colored stage light.', 'night indoor city modern events artificial lowlight',
    { zoom: 4, ev: -1 },
    'Bright stage lights can turn faces white; lower exposure until you can see their faces clearly.',
    'Touch and hold the performer to lock focus and exposure.',
    'Drag the shutter button to the left and hold it to shoot a burst.'],
  ['Forest Macro', 'Moss, dew and leaf detail up close.', 'day forest cloudy rain fog modern detail soft',
    { zoom: 0.5, macro: 1, style: 'Natural', ev: -0.3 },
    'Shoot right after rain for droplets on leaves.'],
  ['Garden Flowers', 'Rich petal color against a soft background.', 'day golden clear cloudy modern detail landscape soft',
    { zoom: 2, style: 'Natural', ev: -0.3 },
    'Shoot in the morning or on a cloudy day: soft light keeps petal colors rich.',
    'Get down to the flower’s height and keep the background far behind it.',
    'Tap the flower to focus.',
    ['macro', 'For a single bloom very close up, use Forest Macro instead.']],
  ['Silky Water', 'Smooth flowing water from a Live Photo.', 'day forest mountain cloudy rain modern landscape soft',
    { style: 'Natural', ev: -0.3, timer: 3, live: 1 },
    'Keep the phone still for the whole Live Photo.',
    'In Photos, open the shot, tap LIVE and choose Long Exposure.'],
  ['Faraway Hills', 'Far hills and dunes, zoomed in so they look stacked.', 'golden day mountain desert coast clear fog modern landscape hardsun',
    { zoom: 4, style: 'Dramatic', ev: -0.3, ratio: '16:9', ap: 4 },
    'Zooming in makes far ridges look close together, stacked in layers.',
    'Low side light brings out ripples in sand and snow.'],
  ['Postcard 1975', 'Sunny, saturated holiday color.', 'day coast mountain city clear retro landscape architecture hardsun',
    { zoom: 0.5, style: ['Vibrant', 0, 30] },
    'Keep the sun behind you for blue skies.',
    'Put a landmark dead center, postcard style.'],
  ['Sunrise Pano', 'A wide sweep of mountains or sea at first light.', 'golden mountain coast clear fog modern landscape backlight',
    { mode: 'Pano', style: 'Amber', ev: -0.3 },
    'Tap the arrow to sweep in the other direction.'],
  ['Group Selfie', 'Everyone in frame from the front camera.', 'day golden night city coast indoor modern people soft lowlight',
    { mode: 'Selfie', timer: 3, live: 1, night: 'auto' },
    ['cs', 'Center Stage widens the frame and can switch to landscape while you hold the phone upright.'],
    'Face the light, not the window behind you.',
    ['fold', 'On iPhone Duo, open it and turn it around, then tap Outer Display Options and move the camera view to the outer display: the back cameras take the selfie, framed there.'],
    ['fold', 'On iPhone Duo, set it down or hold it completely still and tap Smart Take (if the button is not showing, open Camera Controls and tap it there): it takes photos by itself whenever everyone is posed; tap the button again to stop.']],
  ['Back Camera Selfie', 'A sharper selfie from the back cameras, framed on the outer display.', 'day golden city coast mountain clear cloudy modern people soft',
    { zoom: 0.5, style: 'Natural', timer: 3, need: 'fold' }, // its tips only make sense on a foldable, if a link opens it elsewhere
    ['fold', 'The outer display shows you the frame and the shutter.'],
    ['fold', 'Hold it at arm’s length, at eye height or a little above; 0.5x fits you and the place behind you.'],
    ['fold', 'The back cameras see more detail than the front camera, so this is the selfie to keep.']],
  ['Rainy Window', 'Soft city lights through droplets on glass.', 'night blue indoor city rain retro detail lowlight neon',
    { zoom: 2, style: 'Muted B&W', ev: -0.3, night: 'auto' },
    'Tap a drop on the glass to focus there; the lights behind turn into soft circles.',
    'Switch the room lights off to avoid reflections.'],
  ['Fireworks', 'Sharp bursts, or light trails from a Live Photo.', 'night city coast clear modern sky events lowlight',
    { ev: -0.7, live: 1 },
    'Touch and hold where the bursts open to lock focus and exposure.',
    'For trails, open the photo in Photos, tap LIVE and choose Long Exposure.'],
  ['Northern Lights', 'Aurora over a dark landscape, from a tripod.', 'night mountain snowfield coast clear modern sky landscape lowlight',
    { zoom: 0.5, timer: 3, night: 'max', fmt: 'raw12' },
    'Use a tripod or rest the phone on something solid; the longest Night mode times appear only when it is still.',
    'If the aurora is moving fast, pick a shorter Night mode time to keep its shapes.',
    'Put a tree, cabin or ridge in the frame for scale.',
    ['fold', 'No tripod? Half-fold your iPhone Duo and stand it on a wall or a rock: it holds still on its own.']],
  ['Sunset Silhouette', 'Dark shapes against a glowing sky.', 'golden coast desert city mountain clear cloudy modern people sky backlight',
    { zoom: 2, style: ['Vibrant', -20, 20], ev: -1.3 },
    'Tap the brightest part of the sky, then lower exposure until the sky color is rich.',
    'Leave a gap between arms and body so the outline reads clearly.'],
  ['Pet Portrait', 'Soft background for dogs and cats at eye level.', 'day golden city coast forest indoor clear cloudy modern pets soft',
    { mode: 'Portrait' },
    'Get down to your pet’s eye level.',
    'Hold a treat just above the lens to get eye contact.',
    ['pets', 'Portrait mode recognizes dogs and cats as well as people.'],
    ['fold', 'On iPhone Duo open, tap Outer Display Options, then Kid Cue: an animation plays on the outer display, so children and pets look at the camera.']],
  ['Architecture Lines', 'Straight verticals and repeating shapes.', 'day city clear cloudy modern architecture hardsun soft',
    { zoom: 1.2, style: 'Neutral', ev: -0.3, grid: 1 },
    'Watch the Level and keep the phone upright so buildings don’t lean.',
    'Shoot straight on and fill the frame with one repeating pattern.'],
  ['Cinematic Walk', 'Smooth 24 fps video with a film feel.', 'golden blue city coast clear cloudy modern street lowlight',
    { mode: 'Video', video: '4K24' },
    'Walk slowly and keep your elbows in for smoother footage.',
    'Touch and hold the subject to lock focus and exposure so brightness doesn’t jump.'],
  ['Streetlight Glow', 'Warm streetlight glow with a film-era look.', 'night city clear rain retro street lowlight artificial',
    { zoom: 1.5, style: ['Gold', 0, 20, 80], ev: -0.3, night: 'auto' },
    'Shoot along a street lined with lamps for depth.',
    'The Warm style with orange streetlights gives the color of old street lamps.'],
  ['Pink Peaks at Sunset', 'Pink light on peaks just after sunset.', 'golden blue mountain snowfield clear modern landscape lowlight',
    { zoom: 2, style: 'Rose Gold', ev: -0.3, timer: 3, night: 'auto' },
    'Watch the peaks in the minutes after sunset, when the glow turns pink.',
    'Lower exposure so the glow keeps its color; rest the phone on something steady.'],
  ['Ski Trip ’84', 'Faded, warm snow photos like an old album.', 'day snowfield mountain clear snow retro people landscape hardsun',
    { style: ['Gold', 30, 0, 70], ev: 0.7 },
    'Raise exposure so the snow stays white in the faded look.',
    'Bright ski clothing stands out against the muted color.'],
  ['Desert Midday', 'Hard shadows and simple shapes in strong sun.', 'day desert clear modern landscape hardsun',
    { zoom: 2, style: 'Dramatic', ev: -0.7 },
    'Look for one shape and its shadow; midday light makes both graphic.',
    'Keep the phone out of direct sun between shots so it does not overheat.'],
  ['Campfire', 'Faces and flames lit only by the fire.', 'night forest mountain coast desert clear modern people lowlight artificial',
    { style: 'Cozy', ev: -0.7, night: 'off' },
    'Lower exposure so the flames keep their shape.',
    'Faces lit from the side by the fire look best; ask people to hold still.'],
  ['Snowfall Blue', 'Falling snow glowing under streetlights.', 'blue night city snowfield snow modern street backlight lowlight',
    { style: 'Cool Rose', ev: 0.3, night: 'auto' },
    'Stand so a streetlight is behind the falling snow; the flakes will sparkle.',
    'Keep the flash off unless you want the flakes lit up as white dots.'],
  ['Film Portrait', 'A warm, soft portrait with gentle shadows.', 'golden city forest coast clear retro people backlight',
    { mode: 'Portrait', style: ['Amber', 30, 20, 70] },
    'Put the low sun behind your subject for a warm outline.',
    ['styles', 'Tone +30 keeps the dark parts soft and light, like an old print.']],
  ['Playground Burst', 'Sharp frames of kids mid-jump.', 'day city forest clear cloudy modern kids action hardsun soft',
    { zoom: 2, style: 'Vibrant', burst: 1 },
    'Just holding the shutter records a video; drag it left for the burst, then pick the best frame in Photos.',
    ['fold', 'On iPhone Duo open, tap Outer Display Options, then Kid Cue: an animation plays on the outer display, so children and pets look at the camera.']],
  ['Bedtime Story', 'Soft lamp light on a child reading, no flash.', 'night indoor retro kids interiors artificial lowlight',
    { style: 'Cozy', ev: -0.3, night: 'off', live: 1 },
    'Keep the flash off, and turn Night mode off if the moon turns yellow: a long Night exposure blurs a moving child and switches Live Photo off.',
    'Live Photo catches the moment before and after, which helps with wriggly readers.'],
  ['Birthday Candles', 'Faces lit by the cake, candles still glowing.', 'day night indoor modern kids events artificial lowlight',
    { style: 'Amber', ev: -0.7, night: 'off', burst: 1 },
    'Shoot a burst in the second before the blow-out.'],
  ['Things on a Table', 'Objects from straight above in window light.', 'day indoor modern product soft',
    { style: ['Luminous', 0, 0, 80], ev: 0.3, grid: 1 },
    'Stand over the table; when the phone is level, the two crosshairs merge.',
    'Place items on a plain surface and leave breathing room between them.'],
  ['Listing Photo', 'Clean, honest product shots for selling online.', 'day indoor modern product soft',
    { zoom: 2, style: 'Natural', ev: 0.3 },
    'Use 2x from a step back to avoid wide-angle stretching.',
    'Daylight from a window beats ceiling lights for true color.',
    'Shoot every side and any flaw; buyers trust that.'],
  ['Jewelry Macro', 'Tiny detail with the background melted away.', 'day indoor modern product detail soft',
    { macro: 1, style: 'Natural', timer: 3 },
    'Rest the phone on a book so it stays still; the 3 s timer removes the tap shake.',
    ['macro', 'Stay at 1x; phones with macro switch to the Ultra Wide by themselves. Move the piece, not the phone, until the flower icon appears.']],
  ['Dog Run', 'A running dog, sharp and not blurry.', 'day coast forest city clear cloudy modern pets action hardsun soft',
    { zoom: 2, style: 'Vibrant', ev: -0.3, burst: 1 },
    'Crouch low and let the dog run toward you.',
    'Bright daylight gives the fast shutter that freezes the motion; the burst gives you many frames to pick the sharpest.'],
  ['Cat by the Window', 'Soft side light and whiskers in focus.', 'day indoor cloudy clear modern pets soft',
    { mode: 'Portrait', zoom: 2, style: 'Natural' },
    ['pets', 'Portrait mode recognizes cats as well as people.'],
    'Tap your cat’s eye to focus there.',
    'Window light from the side shows the fur texture.',
    ['fold', 'On iPhone Duo open, tap Outer Display Options, then Kid Cue: an animation plays on the outer display, so children and pets look at the camera.']],
  ['Restaurant Plate', 'Appetizing dishes under warm restaurant lamps.', 'night indoor modern food artificial lowlight',
    { zoom: 2, style: 'Luminous', ev: 0.3, night: 'off', lock: 1 },
    'Shoot from a 45° angle for bowls and from above for flat dishes.'],
  ['Street Food Clip', 'Short, steady clips of food being made.', 'day night city clear modern food street soft artificial',
    { mode: 'Video', lock: 1 },
    'Hold the phone with both hands and move slowly; Enhanced Stabilization smooths the rest.',
    'Lock focus and exposure on the food so brightness does not jump as hands move.'],
  ['Sidelines', 'Players and action from the edge of the pitch.', 'day city clear cloudy modern action people hardsun soft',
    { zoom: 4, style: 'Dramatic', ev: -0.3, burst: 1 },
    'Tap the player once so the camera exposes for them, then hold the burst; do not lock focus, since players move.'],
  ['Skate Slow-mo', 'A trick stretched out at 240 frames per second.', 'day golden city clear modern action street hardsun backlight',
    { mode: 'Slo-mo', zoom: 1, slo: '1080p240', ev: -0.3 },
    'Slo-mo needs bright light; shoot in daylight or under strong lamps.',
    'Start recording before the trick and trim the slow part to the landing.'],
  ['Room for Rent', 'Bright, straight rooms for listings.', 'day indoor cloudy clear modern interiors architecture soft',
    { zoom: 0.5, style: 'Natural', ev: 0.3, grid: 1 },
    'Shoot from a corner at chest height with the phone upright; line door frames up with the grid until the Level line turns yellow.',
    'Open the curtains and turn on every lamp.',
    ['uw', 'Lens Correction straightens the wide-angle edges.']],
  ['Museum Hall', 'Grand interiors in dim, mixed light.', 'day night indoor modern interiors architecture lowlight artificial',
    { zoom: 0.5, style: 'Quiet', ev: -0.3, night: 'auto', grid: 1 },
    'Hold still and let Night mode run; museums rarely allow tripods or flash.',
    'Center on a symmetrical hall and let the ceiling fill the top of the frame.'],
  ['Texture Macro', 'Bark, fabric, rust and stone up close.', 'day city forest cloudy clear modern detail soft hardsun',
    { zoom: 0.5, macro: 1, style: 'Dramatic', ev: -0.3 },
    'Light from the side makes texture pop; move around the subject until shadows appear.',
    'Keep the phone parallel to the surface so the whole area stays sharp.'],
  ['Travel Dual Capture', 'You and the view in one clip.', 'day golden city coast mountain clear cloudy modern people landscape soft backlight',
    { mode: 'Video', dual: 1 },
    'Wind Noise Reduction matters most on coasts and ridges.'],
  ['Waterfall Time-lapse', 'Clouds and water sped up over a few minutes.', 'day golden forest mountain coast cloudy clear modern landscape soft',
    { mode: 'Time-lapse', zoom: 0.5, ev: -0.3, night: 'auto' },
    'Rest the phone on a rock or tripod and record for three to five minutes.',
    'Frame some fixed foreground (rocks, a tree) so the moving water and clouds have something still to play against.',
    ['fold', 'Half-fold your iPhone Duo and stand it on a rock or a wall, so the time-lapse holds still without a tripod.']],
  ['Cinematic Portrait', 'Film-style video with a blurred background.', 'golden day city coast forest clear cloudy modern people backlight soft',
    { mode: 'Cinematic', zoom: 1, cine: '4K24', depth: 2, mix: 'cinematic' },
    '24 fps is the frame rate of cinema; keep your movements slow to match.',
    ['cine', 'Leave a few meters between your subject and the background; Cinematic blur looks most natural with real distance behind the person.'],
    ['mix', 'Audio Mix Cinematic keeps voices in front and quiets the background.']],
  ['Light Trails', 'Car lights drawn across a night street.', 'night blue city clear rain modern street architecture lowlight neon',
    { ev: -0.7, timer: 3, live: 1 },
    'Keep the phone still for the whole Live Photo.',
    'For trails, open the photo in Photos, tap LIVE and choose Long Exposure.',
    'Stand on a bridge or corner where traffic flows toward you.'],
  ['Studio Headshot', 'Clean, even portrait under a single lamp.', 'day night indoor modern people artificial soft',
    { mode: 'Portrait', zoom: 2, style: 'Natural', depth: 4, light: 'Studio', tex: 'soft' },
    'Put the lamp at 45° to the face and slightly above eye level.',
    'A daylight bulb, or bouncing the lamp off a white wall, keeps skin from going orange.',
    ['fold', 'On iPhone Duo open, tap Outer Display Options, then Duo Preview: the person sees the frame on the outer display and can fix their pose before you shoot.']],
  // Made around one model's own hardware: need lists what a phone must have to show it (data.js NEED).
  ['Panning Blur', 'A sharp cyclist against a streaked background.', 'golden city clear cloudy modern action street soft',
    { ap: 4, sh: '1/30', burst: 1, need: 'man ap' },
    'Stand side-on to the path and swing your whole upper body with the rider, before, during and after the burst.',
    'A busy, colorful background like shop fronts or a hedge gives the best streaks, so keep bright sky out of the frame.',
    'Shoot in shade or once the sun has dropped behind buildings, because direct sun makes the photos too bright, and stop at dusk, when they turn grainy.'],
  ['No-Blur Living Room', 'Kids and pets on the move indoors, without the blur.', 'day night indoor modern kids pets artificial',
    { sh: '1/125', burst: 1, need: 'man' },
    'Turn on every lamp and open the curtains, because with a fast shutter a dim room comes out grainy.',
    'Catch them coming toward you rather than racing across the room; there is less movement to freeze.',
    ['man', 'If stripes appear across the photo under LED lamps, slide Shutter Speed a little slower until they go away.']],
  ['Tungsten Blue Night', 'Cool movie-film blues with softly glowing lights.', 'blue night city clear rain retro street lowlight neon artificial',
    { style: 'Natural', ev: -0.3, night: 'auto', wb: 'tungsten', tex: 'film', need: 'man tex' },
    'Go in the half hour after sunset, when the sky is deepest blue, and find a street where shop windows, signs and lamps mix.',
    'Faces turn blue in this light, so keep people small in the frame or as dark shapes.'],
  ['Cinematic Chase', 'Smooth 60 fps video of kids at play, background blurred.', 'day golden city coast forest clear cloudy modern kids action hardsun soft',
    { mode: 'Cinematic', cine: '4K60', depth: 4, need: 'cine60' },
    'Crouch to the kids’ height, let them run across in front of you or toward you, not away, and turn with them instead of running along.',
    'Film outside in daylight; Cinematic mode needs plenty of light, and at a higher frame rate each frame gets less of it, so indoors the clip can look grainy.'],
  ['Summer Film Roll', 'Warm holiday snaps with a film look.', 'day coast city clear retro people hardsun',
    { zoom: 1.2, style: 'Natural', ev: -0.3, ap: 4, wb: 'cloudy', tex: 'film', need: 'tex man' },
    'Step back so your friends fill about half the frame, with the beach or street around them.',
    ['tex', 'Texture is added after you shoot and does not show in the viewfinder, so open your first photo and zoom in to check you like it.']],
  ['Moon Up Close', 'The moon’s seas and biggest craters, not a white blob.', 'night blue clear modern sky lowlight',
    { zoom: 8, ev: -2, timer: 3, lock: 1, need: 'z8' },
    'A half moon is already high in the sky at dusk and shows the most craters along its shadow edge; a full moon looks flat.',
    'Rest the phone on a wall, fence or car roof, because zoomed in this far, the smallest wobble blurs the craters.',
    'If the moon is still a white disc after the lock, drag the sun icon beside the yellow box down until its gray seas show.'],
  ['Garden Birds', 'Garden birds up close, without scaring them off.', 'day clear cloudy modern detail action soft hardsun',
    { zoom: 8, style: 'Natural', ev: -0.3, lock: 1, burst: 1, need: 'z8' },
    'Sit still about 3 m from a feeder or bird bath in the morning, when birds feed most; they soon stop minding you.',
    'Lock on the empty perch before a bird lands, not on a bird, so the burst is already sharp when one arrives.',
    'Rest your elbows or the phone on a table, fence or your knee while you wait, because zoomed in this far, a small wobble moves the perch out of the frame.'],
  ['School Play from Your Seat', 'Steady, clear video of your child on stage.', 'day night indoor modern kids events artificial lowlight',
    { mode: 'Video', zoom: 4, ev: -0.7, lock: 1, need: 'z4' },
    'Pick a seat in the front half of the hall with a clear view between heads.',
    'Tuck your elbows in, hold the phone at chest height and dim the screen, so the video stays steady and you do not bother people behind you.',
    'When the stage lights change for a new scene, touch and hold your child again so the brightness fits the new light.'],
  ['Tower Details', 'Clocks, statues and carvings high up on buildings.', 'day golden city clear cloudy modern architecture detail hardsun soft',
    { zoom: 8, style: 'Dramatic', need: 'z8' },
    'Cross the square and shoot from farther back, so you see a statue’s face instead of up its chin.',
    'Low morning or late-day sun from the side brings out carved stone; sun from straight behind you flattens it.',
    'Tap the detail, not the sky, so a bright sky behind it does not make it dark.'],
  ['Storm Clouds RAW', 'Dark, detailed storm clouds you can shape later.', 'day golden mountain coast city cloudy rain modern sky landscape',
    { zoom: 0.5, ev: -0.7, fmt: 'raw48', need: 'raw' },
    'Shoot as the storm moves in or breaks up, when sun lights the land under the dark clouds.',
    ['raw', 'Later in Photos, tap Edit and lower Highlights; the RAW file brings back cloud detail a normal photo would lose.'],
    'Go indoors at the first rumble of thunder; lightning can strike well ahead of the rain.'],
  ['Graduation Cap Toss', 'Film it with sound, then slow the best second later.', 'day golden clear cloudy modern events people hardsun soft',
    { mode: 'Video', video: '4K120', need: 'v120' },
    ['v120', 'Stay on 1x, hold the phone sideways and step back until the group and the sky above them fit, because 0.5x does not record at 120 fps.'],
    ['v120', 'If you closed the Camera app, check that it still shows 120 before the countdown, then keep recording until every cap has landed.'],
    'Afterwards in Photos, tap Edit, then the Playback Speed button, choose a slower speed and drag the bars under the clip so only the toss plays slowly.'],
  ['Crashing Waves Slo-mo', 'Sea spray bursting on rocks, slowed in sharp 4K.', 'day golden coast clear cloudy modern landscape action hardsun backlight',
    { mode: 'Slo-mo', slo: '4K120', ev: -0.3, need: 'slo4k' },
    'Stand well back from the edge and never turn your back on the sea.',
    'Waves come in sets, so frame the rock first and start recording as a big one builds.',
    'With a low sun behind the waves, the spray glows like glitter.'],
  ['Fairy Light Portrait', 'A face lit by a lamp, with the lights blurred into dots.', 'night blue city indoor modern people events artificial lowlight',
    { mode: 'Portrait', depth: 2, ev: -0.3 },
    'Stand your subject two or three meters in front of the lights; the farther behind they are, the bigger the dots.',
    'Let a shop window or lamp light the face from the side, so it stays bright and sharp.',
    'Ask your subject to hold still for each shot, because in dim light even a small movement blurs the face.'],
  ['Home Life in Black & White', 'Candid family moments with the room around them.', 'day indoor retro people kids soft',
    { zoom: 1.2, style: 'Muted B&W', ap: 1.48 },
    'Stand a few steps back so the person fills about a third of the frame and the room tells the rest.',
    'Wait for a real moment, like stirring a pot or turning a page, instead of asking for a pose.',
    'Side light from a window gives black and white its depth, so switch off the ceiling lamps.'],
  ['Friend at the Landmark', 'A friend in front of a famous sight, both clearly seen.', 'day golden city coast mountain clear cloudy modern people architecture',
    { zoom: 1.5, style: 'Bright', ev: -0.3, ap: 4, need: 'z35' },
    'Stand four or five steps back, so your friend shows head to toe with the landmark behind them.',
    'Step sideways until the landmark sits beside their head, not growing out of it.',
    'Keep the sun to one side of you, so both are lit, nobody squints and your shadow stays out of the photo.'],
  ['Selfie with a View', 'A wide, landscape selfie with the scenery behind you.', 'day golden mountain coast city clear cloudy modern people landscape',
    { mode: 'Selfie', style: 'Bright', ev: -0.3, need: 'cs' },
    'Stand with the sun on your face or to one side; if it shines from behind you, your face goes dark.',
    ['cs', 'On your own, tap the rotate icon in the front view for a landscape frame, then the arrows icon to widen it.'],
    ['nocs', 'On your own, hold the phone sideways for a landscape frame and tap the arrows icon in the front view to widen it.'],
    'Step aside so your head does not hide the landmark.',
    'Near railings and edges, grip the phone firmly and press a volume button to shoot instead of tapping.'],
  ['Gift Opening Reactions', 'The child’s joy and your smile in one clip.', 'day night indoor modern kids events soft artificial',
    { mode: 'Video', dual: 1, need: 'dual' },
    'Sit facing the child at their eye level, a step or two back.',
    ['dual', 'Hold the phone at chest height so your own face stays in the small window.'],
    'Start recording before the paper comes off; the biggest smiles come in the first seconds.',
    'Sit by a window or switch on a lamp so the faces are lit; video is cleaner in good light.'],
  ['First Bike Ride', 'Steady video of a wobbly first ride, shot on the run.', 'day city clear cloudy modern kids action hardsun soft',
    { mode: 'Video', zoom: 0.5, video: '2.8K60', act: 1, need: 'act uw' },
    'Start recording a few seconds before they push off, so you don’t miss the first wobbly pedals.',
    'Jog a step ahead and to one side, holding the phone low at handlebar height and pointed back at their face.',
    'Pick an open path in daylight, not under thick trees; if More Light Required appears, move somewhere brighter.'],
  ['Everyone at the Table', 'The whole family around the table, you included.', 'day night indoor modern people events artificial soft lowlight',
    { zoom: 0.5, timer: 10, need: 'uw' },
    'Stand the phone sideways on a shelf or a stack of books at one end of the table, at seated eye height. Then press the shutter and sit down.',
    'Ask everyone to lean in toward the middle of the table, because faces near the edges of a wide photo look stretched.',
    'Turn on the lights over the table and move tall bottles or vases that hide faces.',
    ['fold', 'On iPhone Duo, half-fold it and stand it at one end of the table instead of propping it up.'],
    ['fold', 'On iPhone Duo, set it down or hold it completely still and tap Smart Take (if the button is not showing, open Camera Controls and tap it there): it takes photos by itself whenever everyone is posed; tap the button again to stop.']],
  ['Snowflake Macro', 'Star-shaped snowflakes caught on a dark glove.', 'day city snowfield cloudy snow modern detail soft',
    { macro: 1, style: 'Cool Rose', ev: -0.7, need: 'macro' },
    'Go out on a day well below freezing and let flakes land on a dark wool glove that has been outside for a few minutes, so they do not melt at once.',
    'Set the style and exposure before you catch a flake, then move in and shoot within seconds, breathing away from it.',
    'Focus is paper-thin this close, so tap the flake on the screen and take several shots of each one.'],
  ['Tiny Hands and Toes', 'A baby’s fingers and toes, close up in window light.', 'day indoor modern kids detail soft',
    { macro: 1, style: 'Rose Gold', ev: 0.3, need: 'macro' },
    'Shoot while the baby sleeps, next to a window, with the flash and ceiling lights off.',
    'Keep the window to one side; this close, your phone blocks any light from behind you.',
    'From about a hand’s width away, fill the frame with one foot, or with a tiny hand holding a grown-up’s finger to show how small it is.'],
  ['Two Generations', 'Grandma or grandpa with a grandchild, both faces sharp.', 'day golden modern people kids soft',
    { mode: 'Portrait', zoom: 2, depth: 4 },
    'Ask them to lean in until cheeks or foreheads touch, so both faces are the same distance from the phone.',
    'Turn them toward a window or into open shade; soft light is kind to every age.',
    'Ask the child to whisper a secret in the grandparent’s ear to get a real laugh.',
    ['fold', 'On iPhone Duo, set it down or hold it completely still and tap Smart Take (if the button is not showing, open Camera Controls and tap it there): it takes photos by itself whenever everyone is posed; tap the button again to stop.']],
  ['Napping Pet', 'A sleeping cat or dog, shot quietly from a step away.', 'day golden indoor modern pets soft hardsun',
    { zoom: 2, style: 'Cozy', ev: -0.3, live: 1 },
    'Turn on Silent mode and make sure the flash is off, so no click or flash wakes them (in some countries the shutter sound always plays).',
    'Crouch to the height of the bed or cushion instead of shooting down from standing height.',
    'Keep shooting when they stir; if you just miss a yawn, open the photo in Photos, tap Edit, then Live, and make that frame the Key Photo.'],
  ['Autumn Leaves', 'Reds and golds that glow instead of washing out.', 'day golden forest city clear cloudy modern landscape detail backlight soft',
    { zoom: 2, style: 'Vibrant', ev: -0.3 },
    'Shoot leaves with the sun behind them: lit from behind, they glow like stained glass.',
    'A gray day works too: soft light keeps the reds and yellows deep.',
    'Fill the frame with one tree or branch, and keep white sky out of it.'],
  ['Festive Lights', 'Strings of lights, candles and lanterns, glowing in their own colors.', 'night blue indoor city modern events interiors artificial lowlight',
    { style: 'Cozy', ev: -0.7, night: 'auto' },
    'Leave one lamp on, so the lights glow and the room around them does not turn black.',
    'Lower the exposure until the bulbs show their colors instead of white.',
    'Lean the phone against a door frame or a chair back to keep it still in the dim light.'],
  ['Aquarium', 'Fish behind glass, sharp and without reflections.', 'day night indoor modern pets detail kids artificial lowlight',
    { style: 'Vibrant', ev: -0.3 },
    'Put the lens close to the glass, at a slight angle, so the room does not reflect in it.',
    'Keep the flash off: it bounces off the glass and startles the fish.',
    'For a child watching the fish, step back and let them stand dark against the glowing tank.'],
];

const slug = (n) => n.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-');
// What a phone needs for a recipe made around its own hardware (settings key need: 'z8 raw'); a phone without it
// does not list the recipe. Each flag is checked against DEVICES.
export const NEED = {
  // z4: a telephoto of 4x or longer (the steps use the nearest lens).
  z4: (d) => d.zoom.some((z) => z >= 4), z8: (d) => d.zoom.includes(8), z28: (d) => d.zoom.includes(1.2), z35: (d) => d.zoom.includes(1.5),
  uw: (d) => d.zoom.includes(0.5), raw: (d) => !!d.raw, v120: (d) => !!d.v120, slo4k: (d) => !!d.slo4k, np: (d) => !!d.np,
  ap: (d) => !!d.ap, man: (d) => !!d.man, tex: (d) => !!d.tex, cine60: (d) => d.cine === '4K60', macro: (d) => !!d.macro,
  cs: (d) => !!d.cs, dual: (d) => !!d.dual, act: (d) => !!d.act, cine: (d) => !!d.cine, mix: (d) => !d.nomix,
  // nocs: the earlier front camera, without Center Stage, for a tip about the phones that lack it.
  nocs: (d) => !d.cs,
  // pets: Portrait mode that recognizes dogs and cats (on the iPhone 16e it works with people only).
  pets: (d) => !d.ppl,
  // styles: the current Photographic Styles, with Tone and Color (not the earlier ones of the 15 family, 16e and 17e).
  styles: (d) => !d.oldStyles,
  // fold: a foldable (iPhone Duo): it stands half-folded on its own, and open and turned around it takes selfies with
  // the back cameras, framed on the outer display (Apple's design guidance and developer talks for iPhone Duo).
  fold: (d) => !!d.fold,
};
// Words people type for a recipe that its name and note do not have (fish for the aquarium); search counts them like its
// note. The language packs give theirs as a fourth entry.
export const WORDS = {
 "autumn-leaves": "leaf foliage fall colours colors maple oak",
 "festive-lights": "christmas xmas decorations illuminations diwali diya hanukkah menorah advent garland +christmastree +xmastree",
 "aquarium": "goldfish tropical jellyfish tank coral reef shark turtle zoo oceanarium",
 "fireworks": "year nye 4th fourth july independence sparklers firecrackers diwali +newyear +newyears +fireworks",
 "birthday-candles": "bday party cupcake blow wish smash +birthday",
 "moon-up-close": "supermoon lunar crescent harvest blood",
 "starry-sky": "milky stargazing constellation meteor galaxy",
 "northern-lights": "borealis polar australis arctic",
 "graduation-cap-toss": "commencement mortarboard hats convocation diploma ceremony",
 "school-play-from-your-seat": "recital nativity performance musical choir ballet assembly pageant",
 "gift-opening-reactions": "presents unwrapping unboxing christmas santa stocking",
 "everyone-at-the-table": "thanksgiving feast gathering reunion roast iftar seder christmas",
 "two-generations": "grandparents granny nana grandmother grandfather grandkids grandson granddaughter",
 "tiny-hands-and-toes": "newborn babies feet foot infant",
 "first-bike-ride": "bicycle cycling biking wheels",
 "campfire": "bonfire firepit marshmallow smores camping embers +campfire",
 "garden-birds": "feeder birdwatching birding robin sparrow finch cardinal wildlife",
 "dog-run": "park fetch zoomies frisbee sprint",
 "snowflake-macro": "ice crystal flake frost +snowflake",
 "back-camera-selfie": "rear selfie duo fold foldable outer display",
 // Compounds people also type as two words (sun set, sky line): marked, so they are read together.
 "sunset-silhouette": "+sunset",
 "sunrise-pano": "+sunrise",
 "blue-hour-skyline": "+skyline",
 "studio-headshot": "+headshot",
 "bedtime-story": "+bedtime",
 "waterfall-time-lapse": "+waterfall",
 "streetlight-glow": "+streetlight sodium",
 "plain-daylight": "+daylight",
 "midday-shadows": "+midday",
 // Photographers' words the notes and tips now say plainly (rim light, a long lens; sodium lamps above).
 "golden-glow": "rim backlit",
 "faraway-hills": "telephoto compression long lens"
};
// type comes from the mode; every other group from the tag string.
export const RECIPES = RAW.map(([name, note, tags, { need = '', ...s }, ...tips]) => {
  const t = tags.split(' '), set = norm(s);
  // A tip written ['act', '…'] is about something a phone may lack: it shows only where the phone has it (NEED).
  const r = { id: slug(name), name, note, ...Object.fromEntries(GROUPS.map(([g, c]) => [g, c.filter((k) => t.includes(k))])), s: set,
    tips: tips.map((x) => [].concat(x).at(-1)), tipNeed: tips.map((x) => (Array.isArray(x) ? x[0] : '')), need: need.split(' ').filter(Boolean) };
  r.type = [VIDEO_MODES.includes(set.mode) ? 'video' : 'photo'];
  if (r.time.includes('day') && r.time.includes('night')) r.anyLight = 1; // by day and by night: any light is chosen, sunset and dusk too (matches)
  return r;
});
