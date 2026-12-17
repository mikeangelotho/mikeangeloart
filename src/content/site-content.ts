/** Site identity and page copy belong to the application, not the project database. */

export interface AboutSection {
  readonly id: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
}

export interface ExperienceRole {
  readonly title: string;
  readonly period: string;
}

export interface ExperienceEntry {
  readonly id: string;
  readonly company: string;
  readonly role: string;
  readonly period: string;
  readonly location: string;
  readonly context?: string;
  readonly summary: string;
  readonly progression?: readonly ExperienceRole[];
  readonly highlights: readonly string[];
}

export interface EducationEntry {
  readonly school: string;
  readonly college: string;
  readonly degree: string;
  readonly year: string;
  readonly honors: string;
}

export interface SkillGroup {
  readonly group: string;
  readonly items: readonly string[];
}

export interface SiteContent {
  readonly name: string;
  readonly legalName: string;
  readonly role: string;
  readonly url: string;
  readonly email: string;
  readonly linkedin: string;
  readonly github: string;
  readonly resumeUrl: string;
  readonly description: string;
  readonly ogImage: string;
  readonly homePage: {
    readonly introSummary: string;
    readonly projectsIntro: string;
    readonly contactIntro: string;
  };
  readonly workPage: {
    readonly title: string;
    readonly description: string;
    readonly intro: string;
  };
  readonly aboutPage: {
    readonly description: string;
    readonly intro: string;
    readonly sections: readonly AboutSection[];
    readonly experience: readonly ExperienceEntry[];
    readonly education: EducationEntry;
    readonly skills: readonly SkillGroup[];
  };
  readonly personalPage: {
    readonly title: string;
    readonly description: string;
    readonly intro: string;
    readonly projectsHeading: string;
    readonly supportingHeading: string;
    readonly supportingDescription: string;
    readonly mosaicHeading: string;
    readonly mosaicDescription: string;
    readonly emptyMosaic: string;
  };
}

export const siteContent: SiteContent = {
  name: "Mike Angelo",
  legalName: "Michael DiTomasso",
  role: "Creative Technologist & Art Director",
  url: "https://mikeangelo.art",
  email: "ditomasso.m@gmail.com",
  linkedin: "https://www.linkedin.com/in/mikeangelotho",
  github: "https://github.com/mikeangelotho",
  resumeUrl: "/resume.pdf",
  description:
    "Creative Technologist and Art Director in New Jersey and New York, uniting brand identity, multi-channel campaigns, motion, and custom web design and development.",
  ogImage: "https://cdn.mikeangelo.art/og-default.png",
  homePage: {
    introSummary:
      "I direct brand systems, campaigns, and motion—and design and build custom websites, creative tools, and AI workflows from concept to launch.",
    projectsIntro:
      "Creative tools, visual workspaces, studio platforms, and local AI builds—designed and coded from the ground up.",
    contactIntro:
      "Open to joining a dedicated full-time Creative Technologist, Art Director, or Interactive Design team across NYC, NJ, and Remote—as well as select client web projects.",
  },
  workPage: {
    title: "Work",
    description:
      "Explore client case studies by Mike Angelo across brand direction, integrated campaigns, web design & development, motion, and interactive media.",
    intro:
      "Selected client case studies spanning brand identity, multi-channel campaigns, motion, and bespoke websites—from agency accounts to independent client builds.",
  },
  aboutPage: {
    description:
      "Mike Angelo (Michael DiTomasso) is a Creative Technologist and Art Director in New Jersey and New York, bridging brand identity, campaigns, motion, and custom web development.",
    intro:
      "I’m Mike Angelo (Michael DiTomasso), a Creative Technologist and Art Director based in New Jersey. I bridge brand direction, campaign design, motion, and custom web development—taking ideas from concept and Figma all the way through live websites, interactive tools, and finished films. I’m currently open to joining a dedicated full-time Creative Technologist or Art Director team across NYC, NJ, and Remote.",
    sections: [
      {
        id: "how-i-work",
        title: "How I Work",
        paragraphs: [
          "My work spans automotive, food, fitness, wellness, enterprise insurance, financial services, and independent client websites. I direct brand systems and multi-channel campaigns, edit commercial and social video, craft motion graphics, and design and build custom websites and creative tools.",
          "I like projects where one idea has to hold up across every medium—from print and motion to live events, interactive web apps, and local AI workflows. Moving fluently between Figma, Adobe Creative Cloud, and code keeps creative intent intact all the way through shipping.",
        ],
      },
      {
        id: "why-i-do-it",
        title: "Why I Do It",
        paragraphs: [
          "I’m interested in how images, movement, and interaction change the way something feels. Building my own platforms, creative tools, local AI experiments, and games lets me test those connections outside a client brief.",
          "Away from the screen, I like to hike and get lost in nature, write electric guitar songs that I immediately forget, attempt to skateboard, and stay endlessly curious about engineering, philosophy, and the universe.",
        ],
      },
    ],
    experience: [
      {
        id: "edgar",
        company: "Edgar",
        role: "Principal Creative Technologist & Web Developer",
        period: "Feb 2024 – Present",
        location: "New Jersey · Remote",
        context: "Independent client practice",
        summary:
          "Independent design and development practice delivering custom brand identities, editorial client websites, and self-serve publishing tools.",
        highlights: [
          "Designed and built the flagship Edgar studio site alongside custom client websites for Andrew Jay, Louka, Samantha (The Teaching BCBA), In Good Company, and WoahKat.",
          "Built Edgar Dashboard—a custom studio operations hub and client portal uniting deliverables, invoicing, site analytics, and self-serve website publishing.",
        ],
      },
      {
        id: "looney",
        company: "Looney",
        role: "Lead / Senior Art Director (2021–2024) · Hourly Contract Contributor",
        period: "Sep 2019 – Present",
        location: "Montclair, NJ",
        summary:
          "Progressed from Creative Intern to Lead / Senior Art Director (2021–2024) across flagship automotive, CPG, fitness, enterprise insurance, and financial services accounts; continuing on hourly contract projects for digital, motion, and web work.",
        progression: [
          {
            title: "Art Director & Web Developer (Hourly Contract)",
            period: "Feb 2024 – Present",
          },
          {
            title: "Lead / Senior Art Director",
            period: "Jan 2021 – Feb 2024",
          },
          {
            title: "Art Director",
            period: "Jan 2020 – Jan 2021",
          },
          {
            title: "Creative Intern",
            period: "Sep 2019 – Jan 2020",
          },
        ],
        highlights: [
          "Led multi-channel campaigns, commercial video editing, motion graphics, and web experiences for Benzel-Busch, Bahlsen USA, Gym Source, Chubb, Hudson Valley Credit Union, and Liberty Mutual / Ironshore (2019–2024).",
          "Continue contributing on hourly contract projects for campaign landing pages, HTML5 rich media, motion, and web updates.",
        ],
      },
      {
        id: "loopwell",
        company: "Loopwell",
        role: "Founding Art Director & Creative Technologist",
        period: "Jan 2021 – Feb 2024",
        location: "Montclair, NJ",
        context: "Sister venture launched by Looney founders",
        summary:
          "Built the founding brand identity, custom-extended web presence, and live A/V production infrastructure for Montclair’s wellness hub.",
        highlights: [
          "Co-developed the brand identity system, signage, print collateral, and multi-channel launch creative.",
          "Built and maintained the Squarespace site extended with custom scripts and interactive modules.",
          "Engineered and operated live multi-camera A/V production and streaming for 10+ weekly events.",
        ],
      },
    ],
    education: {
      school: "Kean University",
      college: "Robert Busch School of Design, Michael Graves College",
      degree: "BFA, Interactive Graphic Design",
      year: "2020",
      honors: "Magna Cum Laude",
    },
    skills: [
      {
        group: "Web & Creative Tech",
        items: [
          "TypeScript",
          "SolidJS / SolidStart",
          "JavaScript",
          "HTML5 / CSS3",
          "Tailwind CSS",
          "Cloudflare Workers / D1 / R2",
          "Node.js",
          "REST APIs",
          "Three.js / WebGL",
          "GSAP",
          "D3.js",
          "Playwright & axe-core",
          "Squarespace (Custom JS)",
          "WordPress",
          "Rust",
          "Git / GitHub",
        ],
      },
      {
        group: "Design & Motion",
        items: [
          "Art Direction",
          "Brand Identity",
          "Interactive & Campaign Design",
          "Design Systems",
          "Figma",
          "Photoshop",
          "Illustrator",
          "InDesign",
          "After Effects",
          "Premiere Pro",
          "Motion Design",
          "HTML5 Rich Media",
          "Blender",
          "Godot",
        ],
      },
      {
        group: "AI & Production",
        items: [
          "Claude",
          "ChatGPT",
          "Gemini",
          "Local LLMs (Ollama)",
          "LLM APIs",
          "AI-Assisted Workflows",
          "Rapid Prototyping",
          "Multi-Camera Live Streaming",
          "A/V Event Production",
        ],
      },
    ],
  },
  personalPage: {
    title: "Builds & Tools",
    description:
      "Cruio, Edgar Dashboard, Solobook, GenJam, NetWatch, and Indigo: visual workspaces, studio publishing platforms, book design tools, AI audio rigs, and local AI software by Mike Angelo.",
    intro:
      "Interactive workspaces, publishing tools, studio platforms, and local AI experiments—designed and built end to end.",
    projectsHeading: "Software & Creative Tech",
    supportingHeading: "Smaller Utilities",
    supportingDescription:
      "Focused tools built to speed up my own writing, publishing, and creative workflows.",
    mosaicHeading: "Visual Experiments",
    mosaicDescription: "Renders, sketches, and standalone visual studies.",
    emptyMosaic: "More visual studies coming soon.",
  },
};
