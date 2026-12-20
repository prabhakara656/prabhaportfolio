export const COLLECTIONS = ["experience", "projects", "skills", "education", "certifications", "extras"] as const;
export type Collection = (typeof COLLECTIONS)[number];
export type Value = string | boolean | string[];
export type Item = { id: string; collection: Collection; data: Record<string, Value>; position: number; published: boolean };

export type Section = { key: Collection | "about" | "contact"; title: string; visible: boolean };
export type ResumeSection = { key: Collection | "summary"; title: string; visible: boolean };
export type Settings = {
  name: string; role: string; headline: string; about: string; location: string;
  email: string; phone: string; showPhone: boolean; available: boolean; availableText: string;
  photo: string; logo: string; linkedin: string; github: string; cloudProfile: string; website: string;
  resumeSummary: string; resumeTitle: string; resumePhone: boolean; resumeSections: ResumeSection[];
  seoTitle: string; seoDescription: string;
  accent: string; highlight: string; show3d: boolean; showVideo: boolean; heroVideo: string; heroPoster: string; calmMotion: boolean;
  sections: Section[];
};
export type Content = { settings: Settings; items: Item[] };

export type Field = { name: string; label: string; type: "text" | "long" | "list" | "tags" | "file" | "bool"; help?: string };
const onResume: Field = { name: "onResume", label: "Include on the resume", type: "bool" };

export const FORMS: Record<Collection, { one: string; title: string; fields: Field[] }> = {
  experience: { one: "experience", title: "role", fields: [
    { name: "role", label: "Role", type: "text" },
    { name: "company", label: "Company", type: "text" },
    { name: "period", label: "Dates", type: "text", help: "Example: Dec 2024 - Jan 2025" },
    { name: "location", label: "Location", type: "text" },
    { name: "bullets", label: "What you did", type: "list", help: "One point per line. Start with a verb and add a number where you can." },
    { name: "link", label: "Link", type: "text" }, onResume ] },
  projects: { one: "project", title: "name", fields: [
    { name: "name", label: "Project name", type: "text" },
    { name: "period", label: "Date", type: "text" },
    { name: "summary", label: "Summary", type: "long" },
    { name: "bullets", label: "Details", type: "list", help: "One point per line." },
    { name: "tech", label: "Technologies", type: "tags", help: "Separate with commas." },
    { name: "code", label: "Code link", type: "text" },
    { name: "live", label: "Live link", type: "text" },
    { name: "image", label: "Picture", type: "file" }, onResume ] },
  skills: { one: "skill group", title: "group", fields: [
    { name: "group", label: "Group name", type: "text" },
    { name: "skills", label: "Skills", type: "tags", help: "Separate with commas." }, onResume ] },
  education: { one: "education", title: "degree", fields: [
    { name: "degree", label: "Degree", type: "text" },
    { name: "field", label: "Subject", type: "text" },
    { name: "school", label: "School or college", type: "text" },
    { name: "period", label: "Year", type: "text" },
    { name: "score", label: "Score", type: "text" }, onResume ] },
  certifications: { one: "certificate", title: "name", fields: [
    { name: "name", label: "Certificate", type: "text" },
    { name: "issuer", label: "Issued by", type: "text" },
    { name: "period", label: "Date or status", type: "text" },
    { name: "description", label: "Description", type: "long" },
    { name: "link", label: "Verification link", type: "text" },
    { name: "image", label: "Certificate picture", type: "file" }, onResume ] },
  extras: { one: "achievement", title: "name", fields: [
    { name: "name", label: "Title", type: "text" },
    { name: "period", label: "Date", type: "text" },
    { name: "description", label: "Description", type: "long" },
    { name: "link", label: "Link", type: "text" },
    { name: "image", label: "Picture", type: "file" }, onResume ] },
};

export const text = (i: Item, k: string) => (typeof i.data[k] === "string" ? (i.data[k] as string) : "");
export const list = (i: Item, k: string) => (Array.isArray(i.data[k]) ? (i.data[k] as string[]) : []);
/** On the resume: the entry is ticked and its section is shown. */
export const onPdf = (c: Content, i: Item) => i.data.onResume !== false && c.settings.resumeSections.some((x) => x.key === i.collection && x.visible);
export const of = (c: Content, k: Collection, resume = false) =>
  c.items.filter((i) => i.collection === k && i.published && (!resume || onPdf(c, i))).sort((a, b) => a.position - b.position);

/** Links typed in the admin: allow only web and mail addresses. */
export const href = (raw: string) => {
  const v = raw.trim();
  if (!v) return "";
  if (/^(https?:\/\/|mailto:)/i.test(v) || /^\/(?!\/)/.test(v)) return v;
  return /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(v) ? `https://${v}` : "";
};

const make = (collection: Collection, rows: Record<string, Value>[]): Item[] =>
  rows.map((data, position) => ({ id: `${collection}-${position}`, collection, position, published: true, data: { onResume: true, ...data } }));

export const DEFAULTS: Content = {
  settings: {
    name: "Prabhakara H",
    role: "AI and Machine Learning undergraduate",
    headline: "I came to machine learning by way of mechanical engineering.",
    about: "I'm studying Artificial Intelligence and Machine Learning at SJC Institute of Technology, after a diploma in Mechanical Engineering. I've completed a four-month AI internship with Learner's Byte and a data analytics traineeship at MedTourEasy, and I built a browser chatbot with a personality of its own.",
    location: "Karnataka, India",
    email: "prabhakarahp463@gmail.com", phone: "+91 7676196788", showPhone: false,
    available: true, availableText: "Open to AI, ML and data roles",
    photo: "/prabhakara-h.jpg", logo: "/logo.png", linkedin: "", github: "https://github.com/prabhakara656",
    cloudProfile: "https://www.cloudskillsboost.google/public_profiles/18bad5eb-bfc2-4f59-b0a9-2546e0d921bb", website: "",
    resumeTitle: "AI and Machine Learning Engineer (Entry Level)",
    resumeSummary: "Artificial Intelligence and Machine Learning undergraduate with a diploma in Mechanical Engineering, a 4-month AI internship at Learner's Byte and a 4-week data analytics traineeship at MedTourEasy. Built a browser-based AI chatbot and earned Google Cloud Skills Boost badges in cloud services, infrastructure and data management. Seeking an entry-level role in machine learning, AI development or data analytics.",
    resumePhone: true,
    resumeSections: [
      { key: "summary", title: "Summary", visible: true },
      { key: "skills", title: "Skills", visible: true },
      { key: "experience", title: "Experience", visible: true },
      { key: "projects", title: "Projects", visible: true },
      { key: "education", title: "Education", visible: true },
      { key: "certifications", title: "Certifications", visible: true },
      { key: "extras", title: "Achievements", visible: true },
    ],
    seoTitle: "Prabhakara H, AI and Machine Learning",
    seoDescription: "Portfolio and resume of Prabhakara H, an AI and Machine Learning undergraduate at SJC Institute of Technology.",
    accent: "#24508f", highlight: "#f0a22e", show3d: true, showVideo: true, heroVideo: "/evolution.mp4", heroPoster: "/evolution.jpg", calmMotion: false,
    sections: [
      { key: "about", title: "About", visible: true },
      { key: "experience", title: "Internships", visible: true },
      { key: "projects", title: "Projects", visible: true },
      { key: "skills", title: "Skills", visible: true },
      { key: "certifications", title: "Certificates", visible: true },
      { key: "education", title: "Education", visible: true },
      { key: "extras", title: "Achievements", visible: true },
      { key: "contact", title: "Contact", visible: true },
    ],
  },
  items: [
    ...make("experience", [
      { role: "AI Intern", company: "Learner's Byte", period: "4 months", location: "", link: "", bullets: [
        "Completed the 4-month Visvesvaraya Technological University final-year internship through the Bharat Unnati AI Fellowship.",
        "Earned the TechLeap with ExpertPedia certificate, recognised for contributions, professionalism and positive attitude." ] },
      { role: "Data Analytics Trainee", company: "MedTourEasy Pvt. Ltd.", period: "Dec 2024 - Jan 2025", location: "", link: "", bullets: [
        "Completed a 4-week traineeship focused on applying data analytics to real-world work.",
        "Analysed data and prepared reports using the company's platforms and tools.",
        "Collaborated with the team on live projects, from analysis through to problem solving." ] },
    ]),
    ...make("projects", [
      { name: "AI ChatBot", period: "Sep 2024", summary: "A personal assistant with a witty, youthful voice that keeps its enthusiasm in every reply.", code: "", live: "", image: "",
        tech: ["HTML", "CSS", "JavaScript", "Conversational AI"],
        bullets: [
          "Built a browser-based chat assistant using HTML, CSS and JavaScript.",
          "Designed a consistent personality for the assistant: youthful, witty and eager to help.",
          "Researched Python deep learning frameworks and NLP libraries for language processing." ] },
    ]),
    ...make("skills", [
      { group: "Programming", skills: ["Python", "Java", "C", "C++", "JavaScript", "HTML", "CSS"] },
      { group: "AI and machine learning", skills: ["Machine Learning", "Deep Learning", "Neural Networks", "Natural Language Processing (NLP)", "TensorFlow", "PyTorch", "scikit-learn", "NLTK", "spaCy"] },
      { group: "Data analytics", skills: ["Data Analysis", "Reporting", "NumPy", "Pandas", "Matplotlib"] },
      { group: "Tools and cloud", skills: ["Google Cloud", "Google Colab", "Jupyter Notebook", "VS Code", "Flask", "Django", "Git", "GitHub"] },
      { group: "Currently learning", skills: ["Generative AI", "Large Language Models (LLMs)", "Prompt Engineering", "Retrieval-Augmented Generation (RAG)", "AI Agents", "LangChain", "Hugging Face", "Computer Vision", "MLOps", "SQL", "Data Structures and Algorithms"] },
    ]),
    ...make("certifications", [
      { name: "TechLeap with ExpertPedia", issuer: "Learner's Byte, Bharat Unnati AI Fellowship", period: "4 months", description: "Awarded for completing the VTU final-year internship.", link: "", image: "/learners-byte-certificate.jpg" },
      { name: "Google Cloud Skills Boost badges", issuer: "Google Cloud", period: "Gold League", description: "Badges in Google Cloud services, infrastructure and data management. Moved up from Silver League to Gold League.", link: "https://www.cloudskillsboost.google/public_profiles/18bad5eb-bfc2-4f59-b0a9-2546e0d921bb", image: "" },
      { name: "Mastering DSA with Java", issuer: "", period: "In progress", description: "Data structures and algorithms in Java.", link: "", image: "" },
    ]),
    ...make("education", [
      { degree: "B.E.", field: "Artificial Intelligence and Machine Learning", school: "SJC Institute of Technology", period: "2025 - Present", score: "76.8%" },
      { degree: "Diploma", field: "Mechanical Engineering", school: "K V T Polytechnic", period: "2022", score: "85.67%" },
      { degree: "PUC", field: "Commerce", school: "Government PU College", period: "2020", score: "82.88%" },
      { degree: "SSLC", field: "", school: "S S E A Government High School", period: "2018", score: "75.6%" },
    ]),
  ],
};
