// Every word and link on the site lives here. Change this file to make the site yours.
// Facts come from Matthew's own portfolio copy (matthewportfolio/src/simple/content.js).
// Lines marked DRAFT are stand-ins until he sends his own. The tagline, the line under it and the
// list of what he is working on are his own words (2026-12-07).

const BIRTHDAY = new Date(2010, 9, 12);

function ageToday(now = new Date()) {
  const hadBirthday =
    now.getMonth() > BIRTHDAY.getMonth() ||
    (now.getMonth() === BIRTHDAY.getMonth() && now.getDate() >= BIRTHDAY.getDate());
  return now.getFullYear() - BIRTHDAY.getFullYear() - (hadBirthday ? 0 : 1);
}

const AGE = ageToday();

export const site = {
  name: "Matthew Park",
  tagline: "I have no master, except the wind that blows free.",
  description: `I'm Matthew Park, a ${AGE} Y/O Korean American working on Nudgy, Axiom Pathways and Terac.`,
  summary: `Matthew Park is a ${AGE}-year-old Korean American. He is working on Nudgy, an iPhone assistant, Axiom Pathways, a nonprofit that helps young people land internships at startups, and Terac.`,
  email: "matthew.parkk0@gmail.com",
  // Pages on the full site. A copy with no /api (this repo on its own) links to them by full address.
  callHref: "https://matthewnpark.com/call",
  privacyHref: "https://matthewnpark.com/privacy",
  status: "In Kentucky",
  owner: "Matthew Park",
  year: 2026,
  about: {
    headline: `${AGE}, from Kentucky.`, // DRAFT
    body: "I learn by building, then I watch people use what I built and fix it.", // DRAFT
  },
};

// Four short strengths shown on the About entry. DRAFT.
export const strengths = [
  { title: "Design", body: "Apps and sites, start to finish." },
  { title: "Code", body: "iPhone, Mac and the web." },
  { title: "Content", body: "Building in public." },
  { title: "Company", body: "Nudgy, Axiom Pathways and Terac." },
];

export const people = [
  {
    id: "matthew",
    name: "Matthew Park",
    role: "Founder",
    initials: "MP",
    photo: "assets/images/matthew.webp",
    href: "https://www.instagram.com/matty.park/",
    linkLabel: "@matty.park",
  },
];

// `logo` is the mark drawn in characters in the middle of the sky, and on the small tile in the index.
// Any image with a transparent background works. `logoScale` evens out marks that look big or small.
// `tile` sets the small tile's colours; set `icon` to an image path to use a finished icon instead.
// `photo` is the picture behind the entry: a background painted for it by scripts/posters.mjs
// (run that to repaint them). `backdrop` is the soft colour wash shown while the picture loads,
// and instead of it with ?backdrop=wash in the address.
const works = [
  {
    id: "nudgy",
    name: "Nudgy",
    meta: "iPhone",
    kind: "iPhone app",
    group: "Building",
    description: "An iPhone assistant that listens to your day and quietly does the next thing.",
    href: "https://nudgy.run",
    logo: "/assets/logos/Nudgy-WhiteMark.svg",
    motion: "blink",
    logoScale: 1.56, // The face occupies 68% of the square export.
    icon: "/assets/logos/Nudgy-Sky.svg",
    skyGradient: "linear-gradient(#206cc8, #3d92dc 50%, #7dc0e8)",
    stats: [],
  },
  {
    id: "axiom",
    name: "Axiom Pathways",
    meta: "Nonprofit",
    kind: "Nonprofit, founder",
    description: "A nonprofit that helps young people land real internships at startups.",
    href: "https://axiompathways.org",
    logo: "assets/logos/axiom.png",
    motion: "flight",
    logoScale: 1.08,
    icon: null,
    tile: { letter: "A", background: "#0a7d14", foreground: "#ffffff" },
    backdrop: ["#a8d9a2", "#2c8f38", "#e2f4db", "#0f4f1d"],
    photo: "assets/grounds/axiom.webp",
    stats: [
      { value: "800+", label: "interns" },
      { value: "10+", label: "startups" },
    ],
  },
  {
    id: "terac",
    name: "Terac",
    meta: "New",
    kind: "In the works",
    description: "Something I'm working on. More soon.", // DRAFT: he has not said what Terac is yet
    href: null, // add the link when there is one
    logo: "assets/logos/terac.png",
    motion: "rise",
    logoScale: 1.05,
    icon: null,
    tile: { letter: "T", background: "#1414f5", foreground: "#ffffff" },
    backdrop: ["#aab6ff", "#2424ee", "#e0e5ff", "#0a0a86"],
    photo: "assets/grounds/terac.webp",
    stats: [],
  },
  {
    id: "instagram",
    name: "Instagram",
    meta: "@matty.park",
    kind: "@matty.park",
    group: "Online",
    description: "Where I post what I'm building.", // DRAFT
    href: "https://www.instagram.com/matty.park/",
    logo: "assets/logos/instagram.svg",
    icon: null,
    tile: { letter: "I", background: "#e8618c", foreground: "#ffffff" },
    backdrop: ["#f3a6b9", "#d9577f", "#fbd9b0", "#8e4fb8"],
    photo: "assets/grounds/instagram.webp",
    stats: [],
  },
  {
    id: "youtube",
    name: "YouTube",
    meta: "@Matty_park",
    kind: "@Matty_park",
    description: "The longer videos.", // DRAFT
    href: "https://www.youtube.com/@Matty_park",
    logo: "assets/logos/youtube.svg",
    logoScale: 1.1,
    icon: null,
    tile: { letter: "Y", background: "#e5483f", foreground: "#ffffff" },
    backdrop: ["#f0b8a8", "#c9483c", "#f6e3cf", "#7a2f2a"],
    photo: "assets/grounds/youtube.webp",
    stats: [],
  },
  {
    id: "github",
    name: "GitHub",
    meta: "mattypark",
    kind: "mattypark",
    description: "The code, including this site.", // DRAFT
    href: "https://github.com/mattypark",
    logo: "assets/logos/github.svg",
    icon: null,
    tile: { letter: "G", background: "#24292f", foreground: "#ffffff" },
    backdrop: ["#aab6c4", "#4d5866", "#e3e8ee", "#262c34"],
    photo: "assets/grounds/github.webp",
    stats: [],
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    meta: "Matthew Park",
    kind: "Matthew Park",
    description: "Connect with me on LinkedIn.",
    href: "https://www.linkedin.com/in/matthew-park-487889350/",
    logo: "assets/logos/linkedin.svg",
    tile: { letter: "in", background: "#0a66c2", foreground: "#ffffff" },
    backdrop: ["#147abb", "#085490", "#519ec2", "#052e63"],
    stats: [],
  },
];

const workEntry = (work) => ({
  id: work.id,
  label: work.name,
  meta: work.meta,
  group: work.group,
  drawing: work.logo
    ? { kind: "logo", src: work.logo, scale: work.logoScale ?? 1, motion: work.motion, smoothClouds: Boolean(work.skyGradient) }
    : { kind: "icon" },
  work,
});

// The index. The first entry is home and the last one is the "say hello" screen.
export const entries = [
  { id: "home", label: site.name, sky: true, drawing: { kind: "figure" } },
  ...works.map(workEntry),
  { id: "about", label: "About", group: "Matthew", sky: true, glyph: "figure", drawing: { kind: "figure" } },
  { id: "hello", label: "Say hello", glyph: "hello", drawing: { kind: "figure", place: "top" } },
];

export const HELLO_INDEX = entries.length - 1;

// The say-hello box opens on a menu, and answers questions from this list. Anything it can't
// match is handed on.
export const chat = {
  greeting: "Hi, I'm Matthew. What do you need?",
  placeholder: "Ask me anything",
  thinking: "Folding a reply…",
  fallback: "Good question, and one for me. Email it over and I'll reply.",
  questions: [
    {
      question: "What are you working on?",
      keywords: ["building", "now", "next", "working on", "new", "focus", "current", "nudgy", "terac"],
      answer: "Nudgy, an iPhone assistant that listens to your day and quietly does the next thing. Also Axiom Pathways and Terac.",
    },
    {
      question: "What is Axiom Pathways?",
      keywords: ["axiom", "nonprofit", "intern", "internship", "startup", "chapter"],
      answer:
        "A nonprofit that helps young people land real internships at startups. 800+ interns and 10+ startups so far.",
    },
    {
      question: "How do I reach you?",
      keywords: ["reach", "contact", "email", "dm", "message", "talk", "call", "hire", "work with"],
      answer: "Email matthew.parkk0@gmail.com, or message @matty.park on Instagram.",
    },
  ],

  // Sending Matthew a message from the box. On the full site it lands in his sheet; a copy with
  // no /api hands the finished message to the visitor's email app instead.
  send: {
    here: "Send it to me here",
    cancel: "Never mind",
    back: "Back",
    done: "Done",
    steps: {
      topic: { prompt: "What's it about?" },
      message: { prompt: "What do you want to tell me?", placeholder: "Your message" },
      name: { prompt: "Who's it from?", placeholder: "Your name" },
      email: { prompt: "What's your email?", placeholder: "Your email" },
    },
    topics: ["Work with me", "Nudgy", "Axiom Pathways", "Just saying hi"],
    review: { prompt: "Send this?", to: "To Matthew", send: "Send", change: "Change it" },
    sending: "Sending…",
    sent: (email) => `Sent. I'll write back to ${email}.`,
    failed: "That didn't send. Your message is still here.",
    retry: "Try again",
    emailInstead: "Email it instead",
    handoff: "Ready. It opens in your email app.",
    openEmail: "Open my email",
    errors: {
      empty: "Write a few words first.",
      long: "That's too long. Keep it under 2,000 characters.",
      name: "Add your name.",
      email: "That email doesn't look right.",
    },
    privacy: "privacy",
  },

  // What the box offers when it opens.
  menu: {
    message: "Send a message",
    call: "Book a call",
    ask: "Ask a question",
  },
  ask: { prompt: "Go ahead, or pick one." },
  call: { prompt: "Pick a time on my call page.", button: "Open the call page" },
};

// Shown when the page can't start, or breaks after it has.
export const trouble = {
  title: "The plane didn't take off.",
  body: "Something broke on my end, or the connection dropped.",
  lateTitle: "Something broke.",
  lateBody: "Try loading the page again.",
  retry: "Try again",
  dismiss: "Keep going",
  write: "Or write to",
};
