import type { Dictionary } from "./id";

export const en: Dictionary = {
  meta: {
    title: "Untuk Ririn, Istriku Tersayang 💛",
    description:
      "A calm, safe little digital keepsake for Ririn from her husband, Vinay.",
  },
  common: {
    siteShort: "Untuk Ririn",
    loading: "Just a moment, sayang...",
    save: "Save",
    saving: "Saving...",
    cancel: "Cancel",
    delete: "Delete",
    deleting: "Deleting...",
    edit: "Edit",
    close: "Close",
    confirmDelete: "Are you sure you want to delete this?",
    confirmDeleteDesc: "Once removed, this cannot be undone, sayang.",
    errorGeneric: "Something hiccuped for a moment, sayang. Let's try again gently 💛",
    savedToast: "Saved safely 💛",
    deletedToast: "Removed, sayang.",
    copied: "Copied 💛",
    backHome: "Back to Letter",
    optional: "optional",
  },
  nav: {
    home: "Diary Book",
    diary: "Notes",
    gallery: "Gallery",
    location: "Location",
    logout: "Logout",
    loggingOut: "Leaving...",
    musicOn: "Soft piano on",
    musicOff: "Play soft music",
  },
  location: {
    eyebrow: "Private Map",
    title: "Live Location",
    subtitle:
      "Only runs when you explicitly allow it. Coordinates stay right here in your browser and are never sent or saved to the backend.",
    start: "Start Tracking",
    stop: "Stop Tracking",
    refresh: "Refresh Location",
    recenter: "Recenter",
    status: {
      idle: "Paused",
      active: "Active",
      paused: "Paused",
      denied: "Permission Denied",
      unavailable: "Unavailable",
    },
    privacyTitle: "Privacy & Consent",
    privacyDesc:
      "Your browser only accesses location after you tap 'Start Tracking', and stops immediately when you tap 'Stop Tracking' or leave this page.",
    latitude: "Latitude",
    longitude: "Longitude",
    accuracy: "Accuracy",
    lastUpdated: "Last updated",
    never: "Not yet",
    nearbyToggle: "Show nearby places",
    nearbyLoading: "Finding nearby places...",
    nearbyCount: "places nearby",
    nearbyError: "Couldn't load nearby places.",
    manualTitle: "Manual Location",
    manualHint: "If GPS is unavailable, search a city or enter coordinates:",
    manualPlaceholder: "Search city (e.g., Jakarta, Bali, Mumbai)",
    manualSearch: "Search",
    manualApplyCoords: "Set Coords",
    manualNotFound: "Location not found.",
    permissionHelp:
      "Location permission was denied. Enable it in your browser site settings or pick a manual location below.",
    httpsWarning:
      "Live GPS requires HTTPS or localhost in your browser.",
    emptyMapHint: "Tap 'Start Tracking' or pick a manual location to center the map.",
    badgeLive: "Live GPS",
    badgeManual: "Manual",
    whoAmI: "I am...",
    customNamePlaceholder: "Other name (optional)",
    shareBtn: "Share My Location on Our Map",
    sharingBtn: "Sharing...",
    removePinBtn: "Remove My Pin",
    sharedSuccess: "Your pin is now on our map 💛",
    removedSuccess: "Your pin has been removed.",
    distanceTitle: "Distance Between Us",
    routeAir: "Shortest air path",
    routeRoad: "Shortest road route",
    estFlight: "Est. flight",
    estDrive: "Est. drive",
    sameSkyNote: "Same sky, soon one warm hug 💛",
    peopleTitle: "Shared Pins On Our Map",
    noSharedYet: "No shared pins yet. Pick your name & tap 'Share My Location' 💛",
    refreshPins: "Refresh Pins",
    fitRoute: "Fit Route",
    consentNote:
      "Your location is only shared on our private map when you explicitly tap 'Share My Location', and can be removed anytime.",
  },
  book: {
    coverEyebrow: "Private Edition · Vinay & Ririn",
    coverTitle: "Untuk Ririn,\nIstriku Tersayang",
    coverSubtitle:
      "A quiet little keepsake book—holding letters, milestones, comfort notes, and our favorite songs to gently remind you that you are always safe here.",
    coverOpen: "Open Our Diary 💛",
    coverHint: "Swipe left/right or use the arrows to turn pages",
    prevPage: "Previous Page",
    nextPage: "Next Page",
    pageLabel: "Page",
    ofLabel: "of",
    closeBook: "Close Cover",
    contents: "Chapters",
    tabs: {
      letter: "Letter",
      timeline: "Path",
      promises: "Daily Care",
      dreams: "Dreams",
      comfort: "Calm",
      songs: "Our Songs",
      album: "Album",
      entries: "Notes",
      closing: "Hug",
    },
    giftBadge: "A Little Gift From Your Husband 💛",
    albumTitle: "Our Memory Album",
    albumSubtitle:
      "Upload photos right here—every memory automatically connects to your Gallery and Our Path.",
    albumAdd: "Upload Photo",
    albumOpenGallery: "Open Full Gallery",
    albumEmpty:
      "No photos in our album yet, sayang. Upload our first moment together to fill these pages 💛",
    albumLinkLabel: "Connect to a milestone (optional)",
    entriesPeekTitle: "Recent Diary Pages",
    entriesPeekSubtitle:
      "Little stories we've written together inside this book.",
    entriesPeekEmpty:
      "No diary notes written yet, sayang. Let's write our very first page 💛",
    entriesOpenFull: "Open & Write Notes",
  },
  songs: {
    eyebrow: "Music & Quiet Sounds",
    title: "Our Diary Playlist 💛",
    subtitle:
      "Add songs that feel like us—upload MP3/M4A files from your phone or paste a YouTube / Spotify link. Music keeps playing gently as you flip pages.",
    addButton: "Add Song",
    addTitle: "Add a Song to Our Diary",
    addDesc:
      "Choose a song that brings calm, a smile, or reminds you of us. Upload audio directly or paste a link.",
    modeUpload: "Upload Audio",
    modeLink: "YouTube / Spotify Link",
    fieldTitle: "Song Title",
    fieldTitlePlaceholder: "e.g., Until We're Old",
    fieldArtist: "Artist",
    fieldArtistPlaceholder: "Optional artist name",
    fieldNote: "Little dedication note",
    fieldNotePlaceholder: "e.g., This song always reminds me of your smile...",
    fieldFile: "Choose audio file (MP3, M4A, WAV · max 25MB)",
    fieldUrl: "YouTube, Spotify, or audio link",
    fieldUrlPlaceholder: "https://youtube.com/watch?v=... or Spotify link",
    saveButton: "Save Song 💛",
    saving: "Saving song...",
    savedToast: "Song added to our diary 💛",
    deletedToast: "Song removed from playlist.",
    uploadError: "Could not upload song. Please keep it under 25MB, sayang.",
    invalidUrl: "Please enter a valid link (https://...), sayang.",
    pianoTitle: "Built-in Soft Piano",
    pianoArtist: "Warm Melody · For Ririn",
    pianoNote: "Always ready whenever you need something gentle before sleep.",
    playing: "Playing",
    play: "Play",
    pause: "Pause",
    emptyTitle: "No extra songs yet, sayang",
    emptyDesc:
      "While you pick your favorite songs to add, feel free to play the soft built-in piano above 💛",
    deleteConfirmTitle: "Delete this song?",
    deleteConfirmDesc: "This song will be removed from our diary playlist.",
    nowPlaying: "Now Playing",
    openPlayer: "Open music player",
  },
  login: {
    badge: "Just For Us Two 💛",
    title: "Untuk Ririn, Istriku Tersayang 💛",
    subtitle:
      "Come in whenever you're ready, sayang. This quiet corner is only for the two of us—safe, unhurried, and completely free of pressure.",
    usernameLabel: "Username",
    usernamePlaceholder: "Enter username",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter password",
    submit: "Open Our Space 💛",
    submitting: "Opening gently...",
    errorInvalid: "Wrong username or password, sayang 💛",
    errorEmpty: "Please enter both username and password, sayang 💛",
    errorRateLimited:
      "Too many attempts. Please wait {seconds} seconds, sayang 💛",
    errorConfig: "Connection settings are missing. Please check .env.local.",
    footnote: "Made patiently by your husband, Vinay.",
  },
  settings: {
    button: "Settings",
    title: "Account Settings",
    subtitle: "Manage your private account security gently.",
    signedInAs: "Signed in as",
    changePasswordTitle: "Change Password",
    currentPassword: "Current password",
    newPassword: "New password (min. 10 characters)",
    confirmPassword: "Confirm new password",
    passwordTooShort: "New password must be at least 10 characters, sayang.",
    passwordMismatch: "New passwords do not match.",
    currentPasswordWrong: "Current password is incorrect.",
    passwordUpdated: "Password updated safely 💛",
    savePassword: "Save New Password",
    strengthWeak: "Weak — try adding numbers or symbols",
    strengthMedium: "Good — a little longer makes it stronger",
    strengthStrong: "Strong & safe 💛",
  },
  theme: {
    label: "Theme",
    createBtn: "New Theme",
    creatorTitle: "Create Custom Theme",
    creatorSubtitle:
      "Pick an accent color and paper tone that feels just like you 💛",
    nameLabel: "Theme name",
    namePlaceholder: "e.g., Sunset Beach",
    accentLabel: "Accent color",
    pickColor: "Pick any color",
    paperLabel: "Paper tone",
    previewLabel: "Preview",
    previewButton: "Open Diary",
    saveButton: "Save & Apply 💛",
    createdToast: "Your custom theme is live 💛",
    savedList: "Your custom themes",
  },
  hero: {
    eyebrow: "A Little Corner Just For You, Wifey 💛",
    headline: "For Ririn — The Incredible Woman I Love",
    subtitle:
      "Not just pretty words or sweet promises, but a quiet place to keep our story, honor every feeling you carry, and gently remind you that you are always safe with me.",
    cta: "Open Your Letter 💛",
    secondaryCta: "Write in Our Diary",
    scrollHint: "Take your time reading, wifey",
  },
  letter: {
    eyebrow: "A Quiet Letter For You",
    title: "I Hear You & Understand Your Heart",
    intro:
      "Thank you for being so open and completely honest with me. I don't want to rush anything—I just want you to know that every feeling you have makes sense and matters.",
    signatureLine:
      "You're right, sayang—words and promises alone are never enough of a guarantee. I'm not asking you to trust me completely today. Let time, patience, and how I show up every day speak for how serious I am.",
    cards: [
      {
        tag: "01 · Your Strength",
        title: "Your Remarkable Strength",
        body:
          "I see how hard you work every single day for your children and your home. Even when you're exhausted, you keep showing up with such a genuine heart. I admire you not for anything on the surface, but for your resilience and warmth.",
      },
      {
        tag: "02 · Wholehearted Love",
        title: "Love Without Conditions",
        body:
          "No matter how you're doing—tired, busy, or sad—I still love all of you. Not just the outside, but your heart, your honesty, and everything you fight through. You never have to pretend to be strong or perfect with me, wifey.",
      },
      {
        tag: "03 · Emotional Safety",
        title: "Your Fears Are Real, and I Respect Them",
        body:
          "Your comfort and feeling of safety matter far more than anything else. Every decision stays in your hands, and I always respect your boundaries, wifey. Whenever something feels uncertain, we talk it through calmly together.",
      },
    ],
  },
  timeline: {
    eyebrow: "Our Little Path",
    title: "Our Small Footprints",
    subtitle:
      "Never about moving fast—only about the quiet, ordinary moments that slowly start to feel like home.",
    attachPhoto: "Add a photo to this moment",
    photosCount: "photos saved",
    milestones: [
      {
        key: "honest_opening" as const,
        label: "An Honest Beginning",
        title: "When You Trusted Me With the Truth",
        description:
          "Thank you for letting me see your fears and what you went through before. You taught me that loving you means building a safe space, never pushing you to trust faster than you're ready.",
      },
      {
        key: "morning_vcall" as const,
        label: "Warm Mornings",
        title: "Morning Video Calls & Contagious Smiles",
        description:
          "Short morning calls—sometimes still sleepy, sometimes me getting adorably flustered—somehow always make my whole day lighter and softer.",
      },
      {
        key: "simple_warmth" as const,
        label: "Everyday Warmth",
        title: "Small Things Done Consistently",
        description:
          "Nothing has to be dramatic. Just checking in, reminding each other to eat, and listening without judgment. Even when I'm dizzy from too much coding, you still feel like home.",
      },
      {
        key: "movie_date" as const,
        label: "Time Together",
        title: "Movie Dates & Unhurried Talks",
        description:
          "Watching something together, laughing softly, and talking with nowhere else to rush off to. Simple on the outside, completely full on the inside.",
      },
    ],
  },
  promises: {
    eyebrow: "Action Over Words",
    title: "Not Empty Promises, Just Daily Care",
    subtitle:
      "No grand speeches here. Just four steady things I want to keep showing you slowly, through time and action.",
    tapHint: "Tap to open 💛",
    tapClose: "Tap to close",
    cards: [
      {
        number: "01",
        frontTitle: "Patient & Pressure-Free",
        frontSub: "Always at your pace",
        backBody:
          "I won't rush you or force anything. Whenever you need a pause, space to think, or to go slower, I respect your rhythm completely, sayang.",
      },
      {
        number: "02",
        frontTitle: "Proven Over Time",
        frontSub: "Let consistency speak",
        backBody:
          "Sweet words are easy for anyone to say. I want to show up through quiet consistency: being honest, staying steady, and talking things out calmly when something weighs on us.",
      },
      {
        number: "03",
        frontTitle: "Here When You're Tired & Happy",
        frontSub: "Never only on easy days",
        backBody:
          "Heavy days, noisy evenings at home, or a mind that won't quiet down—I don't only want the smiling parts. When you're tired, you're safe to lean in and be real with me.",
      },
      {
        number: "04",
        frontTitle: "Choosing You Wholeheartedly",
        frontSub: "All of you, istriku",
        backBody:
          "Never just for how you look, but for who you truly are—your heart, the way you love your children, and your honesty. Every day I learn to care for your trust gently.",
      },
    ],
  },
  dreams: {
    eyebrow: "Whenever the Time Is Right",
    title: "Our Dreams When We Finally Meet",
    subtitle:
      "Not a checklist to rush—just gentle daydreams we keep warm for later.",
    steps: [
      {
        step: "01",
        title: "Our First Tight, Quiet Hug",
        description:
          "When the distance finally ends, I just want to hold you warmly and unhurriedly—until you can truly feel how safe you are right there.",
      },
      {
        step: "02",
        title: "A Quiet Date Near the Beach",
        description:
          "A slow walk beside the waves as the sky turns amber-gold, talking with no rush, just sea breeze and your voice.",
      },
      {
        step: "03",
        title: "Rings & Honoring You Openly",
        description:
          "Never hidden away. I want to honor you properly—so you can stand beside me with pride and peace as istriku.",
      },
      {
        step: "04",
        title: "A Cinema Date for Two",
        description:
          "Sharing popcorn, sitting side by side with no phone screens between us, laughing softly, and still talking about the movie on the way home.",
      },
    ],
  },
  comfort: {
    eyebrow: "Quiet Corner",
    title: "Open When You Need Calm 💛",
    subtitle:
      "When your mind feels loud or your body feels heavy, pick what you need right now, sayang.",
    editButton: "Edit Note",
    editTitle: "Edit Comfort Note",
    titleLabel: "Title (ID)",
    bodyLabel: "Message (ID)",
    titleEnLabel: "Title (EN)",
    bodyEnLabel: "Message (EN)",
    tabs: {
      overthinking: {
        label: "Worried / Overthinking",
        title: "Take one slow breath first, sayang",
        body:
          "It makes complete sense when your thoughts spiral and make you cautious. You're not wrong for protecting your heart. You don't have to decide or solve everything tonight. Whenever something makes you uneasy, just tell me gently and we'll talk it through calmly. I'm right here, not going anywhere. 💛",
      },
      tired_home: {
        label: "Tired From Home & Kids",
        title: "Rest now, my strong woman",
        body:
          "I know how full your days are and how many people lean on you. If tonight something is still undone or you feel completely drained, that is more than okay. You already gave your best today. Have some warm water, lie down, and let yourself rest with zero guilt, istriku. 💛",
      },
      missing_me: {
        label: "Missing Me",
        title: "I'm missing you too, wifey",
        body:
          "It's funny—even when I'm pretending to focus on code, I still catch myself smiling just remembering your voice or your laugh. Whenever you miss me, send a little message or call—you never disturb me. Close your eyes for a moment and picture my warm hug from afar. We'll talk soon, sayang. 💛",
      },
    },
  },
  footer: {
    quote: "I love you always and forever, wifey. 🥹❤️",
    signoff: "— Your husband, Vinay",
    hugButton: "Send a Long-Distance Hug 💛",
    hugMessage:
      "A warm hug and a quiet feeling of safety sent to Ririn. Sleep well tonight, sayang. 💛",
    hugCounterLabel: "hugs sent today",
    diaryLink: "Open Our Diary",
    galleryLink: "View Photo Gallery",
  },
  diary: {
    eyebrow: "Shared Notes",
    title: "Our Diary 💛",
    subtitle:
      "A soft place to keep small stories, honest feelings, tiring days, or sweet moments we never want to forget.",
    writeButton: "Write a Memory",
    emptyTitle: "No entries yet, sayang",
    emptyDesc:
      "Whenever something small happens today—happy, tired, or just missing each other—write it gently right here 💛",
    formTitleCreate: "Write a New Memory",
    formTitleEdit: "Edit Memory",
    fieldTitle: "Title",
    fieldTitlePlaceholder: "e.g., A morning call that made me smile",
    fieldMood: "How today feels",
    fieldDate: "Date",
    fieldBody: "Your note",
    fieldBodyPlaceholder:
      "Write whatever is on your heart—it doesn't have to be neat or perfect...",
    fieldPhotos: "Add photos",
    attachMore: "Upload more photos",
    saveCreate: "Save Memory 💛",
    saveEdit: "Save Changes",
    savedCreate: "Our memory is saved 💛",
    savedEdit: "Memory updated 💛",
    deleteConfirmTitle: "Delete this memory?",
    deleteConfirmDesc:
      "This entry will be permanently removed from our diary list.",
    entriesCount: "memories saved",
    writtenIn: "Written in",
    photosAttached: "photos",
    allMoods: "All",
  },
  gallery: {
    eyebrow: "Memory Album",
    title: "Our Gallery 💛",
    subtitle:
      "Little snapshots we keep close. Every photo is private and visible only to the two of us.",
    uploadButton: "Add Photos",
    uploadTitle: "Save New Photos",
    uploadDesc:
      "Pick multiple photos at once from your camera or gallery. Automatically resized so uploads stay fast and gentle on mobile data, sayang.",
    emptyTitle: "No photos yet—let's save our first moment together 💛",
    emptyDesc:
      "Sunset skies, warm coffee, video call screenshots, or a small smile today—every piece belongs here.",
    filterAll: "All",
    filterMilestones: "Milestones",
    editCaptionTitle: "Edit Photo Caption",
    captionLabel: "Caption",
    captionPlaceholder: "A little story behind this photo...",
    dateLabel: "Photo date",
    milestoneLabel: "Link to Our Small Footprints",
    milestoneNone: "Not linked",
    deleteConfirmTitle: "Delete this photo?",
    deleteConfirmDesc:
      "This photo will be removed from our private gallery and storage.",
    lightboxPrev: "Previous",
    lightboxNext: "Next",
    lightboxHint: "Swipe left/right on mobile",
    photosCount: "photos",
    noCaption: "No caption yet",
  },
  uploader: {
    dropTitle: "Tap to choose photos or open camera",
    dropSub: "Multiple photos welcome · Auto-compressed (~1600px)",
    compressing: "Optimizing photo size...",
    uploading: "Uploading safely...",
    captionPlaceholder: "Short caption (optional)",
    dateLabel: "Date",
    remove: "Remove",
    uploadCount: "Upload",
    photoWord: "photo(s)",
    uploadDone: "Photos saved to our gallery 💛",
    uploadError: "Some photos couldn't be uploaded. Please try again, sayang.",
    invalidFile: "That file doesn't look like an image, sayang.",
  },
};
