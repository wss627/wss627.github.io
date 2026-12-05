import { Suspense } from "react";
import Link from "next/link";
import {
  education,
  email,
  experience,
  facebookUrl,
  featuredBrandCollaborations,
  instagramUrl,
  linkedinUrl,
  projects,
  portfolioCategories,
  skillGroups,
  youtubeUrl,
} from "./data";
import { getPublishedProjects } from "../lib/projects";
import { resolveBrandCollabViewCounts } from "../lib/youtube";
import PortfolioGrid from "./portfolio-grid";
import ThemeSwitcher from "./theme-switcher";
import CvDownloadLink from "./cv-download-link";
import { HeroWallStage } from "./hero-motion-stage";
import AboutWorldMap from "./about-world-map";

function Eyebrow({ children }) {
  return <p className="eyebrow">{children}</p>;
}

function SectionHeading({ number, children }) {
  return (
    <div className="section-heading">
      <span className="section-number">{number}</span>
      <h2>{children}</h2>
    </div>
  );
}

function Arrow({ diagonal = false }) {
  return <span aria-hidden="true" className="arrow">{diagonal ? "↗" : "→"}</span>;
}

function Header() {
  return (
    <header className="topbar">
      <div className="brand-lockup">
        <a className="wordmark" href="#home" aria-label="LUCY PORTFOLIO home" translate="no">
          LUCY PORTFOLIO<span>®</span>
        </a>
        <span className="brand-owner">Creative &amp; Digital Portfolio</span>
      </div>
      <nav aria-label="Main navigation">
        <a href="#work">Work</a>
        <Link href="/youtube">Videos</Link>
        <a href="#about">About</a>
        <a href="#experience">Experience</a>
        <a href="#education">Education</a>
        <a href="#contact">Contact <Arrow /></a>
        <ThemeSwitcher />
      </nav>
    </header>
  );
}

function Hero({ cmsProjects = [] }) {
  const managedSlugs = new Set(cmsProjects.map((project) => project.slug));
  const allProjects = [
    ...cmsProjects.map((project) => ({ ...project, graphic: project.title?.toUpperCase() })),
    ...projects.filter((project) => !managedSlugs.has(project.slug)),
  ];

  const graphicPinnedOrder = ["donut-postcard", "cafe-humble", "mushroom-farm", "shiny-handmade"];
  const graphicDesignLane = allProjects
    .filter((project) => project.categories?.includes("graphic-design") || project.slug === "shiny-handmade")
    .sort((a, b) => {
      const rankA = graphicPinnedOrder.includes(a.slug) ? graphicPinnedOrder.indexOf(a.slug) : graphicPinnedOrder.length;
      const rankB = graphicPinnedOrder.includes(b.slug) ? graphicPinnedOrder.indexOf(b.slug) : graphicPinnedOrder.length;
      return rankA - rankB;
    })
    .slice(0, 6)
    .map((project, index) => ({
      ...project,
      ...(project.slug === "retail-product-and-campaign-design"
        ? {
            cover_url: "/projects/digital-marketing/california-umbrella-cover.jpg",
            cover_url_light: "/projects/digital-marketing/california-umbrella-cover-light.jpg",
          }
        : project.slug === "investor-website-redesign"
        ? {
            cover_url: "/projects/digital-marketing/capital-futures-cover.jpg",
            cover_url_light: "/projects/digital-marketing/capital-futures-cover-light.jpg",
          }
        : {}),
      n: String(index + 1).padStart(2, "0"),
    }));

  const ietaiwanProject = allProjects.find((project) => project.slug === "ietaiwan-podcast");
  const lucyPersonalMedia = allProjects.find((project) => project.slug === "lucy-heading-to-the-world");
  const defaultLaneTwo = [
    ...(ietaiwanProject ? [{ ...ietaiwanProject, cover_url: "/projects/social-media/ietaiwan-podcast-logo.png", cover_fit: "contain", cover_bg: "#050505" }] : []),
    {
      slug: "ietaiwan-podcast-social-feed",
      title: "ieTaiwan Podcast · Social Feed",
      client: "SOCIAL MEDIA",
      cover_url: "/projects/social-media/ietaiwan-podcast-social-feed.jpg",
      graphic: "PODCAST / FEED",
    },
    ...(lucyPersonalMedia ? [{ ...lucyPersonalMedia, cover_url: "/projects/social-media/lucy-heading-to-the-world-cover.jpg", cover_fit: undefined, cover_position: "center 60%", wall_mask: "blue-bl" }] : []),
    {
      slug: "lucy-youtube-channel-wall",
      title: "萱頭 Head The World · YouTube Channel",
      client: "YOUTUBE · @WSS627",
      cover_url: "/projects/youtube/youtube-channel-wall.jpg",
      graphic: "YOUTUBE / WALL",
    },
    { slug: "wall-default-2-1", title: "Branding & Visual Identity", client: "BRANDING", graphic: "BRAND / IDENTITY", n: "01" },
    { slug: "wall-default-2-2", title: "Brand Collaborations", client: "COLLABORATIONS", graphic: "BRAND / COLLAB", n: "02" },
    { slug: "wall-default-2-3", title: "Campaign Direction", client: "STRATEGY", graphic: "VISUAL / STORY", n: "03" },
    { slug: "wall-default-2-4", title: "Packaging & Print", client: "PRINT MEDIA", graphic: "FORM / CRAFT", n: "04" },
    { slug: "wall-default-2-5", title: "Art Direction", client: "CREATIVE", graphic: "COLOR / SHAPE", n: "05" },
    { slug: "wall-default-2-6", title: "Visual Systems", client: "SYSTEMS", graphic: "GRID / RHYTHM", n: "06" },
  ]
    .slice(0, 6)
    .map((project, index) => ({
      ...project,
      ...(project.slug === "retail-product-and-campaign-design"
        ? {
            cover_url: "/projects/digital-marketing/california-umbrella-cover.jpg",
            cover_url_light: "/projects/digital-marketing/california-umbrella-cover-light.jpg",
          }
        : project.slug === "investor-website-redesign"
        ? {
            cover_url: "/projects/digital-marketing/capital-futures-cover.jpg",
            cover_url_light: "/projects/digital-marketing/capital-futures-cover-light.jpg",
          }
        : {}),
      n: String(index + 1).padStart(2, "0"),
    }));

  const brandCollabWallCovers = {
    "/projects/brand-collaborations/toko-vs-speak-cover.jpg": "/projects/brand-collaborations/wall-toko.jpg",
    "/projects/brand-collaborations/lccnet-cover.jpg": "/projects/brand-collaborations/wall-lccnet.jpg",
    "/projects/brand-collaborations/skyscanner-cover.jpg": "/projects/brand-collaborations/wall-skyscanner.jpg",
    "/projects/brand-collaborations/coupang-cover.jpg": "/projects/brand-collaborations/wall-coupang.jpg",
  };
  const brandCollabWallTiles = [
    ...featuredBrandCollaborations
      .filter((item) => Boolean(brandCollabWallCovers[item.cover_url]))
      .map((item, index) => ({
        slug: `wall-collab-${index + 1}`,
        title: item.title,
        client: item.brand,
        cover_url: brandCollabWallCovers[item.cover_url] || item.cover_url,
        cover_position: "center center",
        graphic: item.graphic,
        href: "/brand-collaborations",
      })),
    {
      slug: "wall-collab-italki",
      title: "italki — 1-on-1 Online Language Learning",
      client: "italki · Paid Partnership",
      cover_url: "/projects/brand-collaborations/wall-italki.jpg",
      cover_position: "center center",
      graphic: "ITALKI / PAID PARTNERSHIP",
      href: "/brand-collaborations",
    },
  ];

  const laneThreeGraphics = [
    { slug: "wall-default-3-2", title: "Social Media Content", client: "SOCIAL", graphic: "REEL / CONTENT", n: "02" },
    { slug: "wall-default-3-3", title: "Digital Marketing", client: "DIGITAL", graphic: "GROWTH / MEDIA", n: "03" },
    { slug: "wall-default-3-4", title: "Content Strategy", client: "NARRATIVE", graphic: "IDEA / VOICE", n: "04" },
    { slug: "wall-default-3-1", title: "Video & YouTube", client: "VIDEO", graphic: "MOTION / FRAME", n: "01" },
    { slug: "wall-default-3-5", title: "Short-Form Stories", client: "CREATOR", graphic: "CUT / PACE", n: "05" },
    { slug: "wall-default-3-6", title: "Selected Archive", client: "LUCY PORTFOLIO", graphic: "WORK / ARCHIVE", n: "06" },
  ];

  const defaultLaneThree = [];
  const maxLaneThreePairs = Math.max(brandCollabWallTiles.length, laneThreeGraphics.length);
  for (let i = 0; i < maxLaneThreePairs; i += 1) {
    if (brandCollabWallTiles[i]) defaultLaneThree.push(brandCollabWallTiles[i]);
    if (laneThreeGraphics[i]) defaultLaneThree.push(laneThreeGraphics[i]);
  }

  const wallColumns = [graphicDesignLane, defaultLaneTwo, defaultLaneThree];

  const heroCopy = (
    <div key="hero-copy" className="hero-copy">
      <Eyebrow>Creative &amp; Digital Portfolio / Based in Ireland</Eyebrow>
      <h1>Hi, I’m<br /><em>Lucy.</em></h1>
      <p className="hero-manifesto">I create.<br />I design.<br />I connect.</p>
      <p className="hero-name">Shao Shiuan (Lucy) Wang</p>
      <p className="hero-intro">An independent creative professional based in Dublin, Ireland, working across graphic design, visual identity, content, video, social media, and digital marketing.</p>
      <div className="hero-actions">
        <a className="text-link" href="#work">Explore selected work <Arrow /></a>
        <CvDownloadLink className="text-link">Download CV <Arrow /></CvDownloadLink>
      </div>
    </div>
  );

  return (
    <section className="hero" id="home">
      <HeroWallStage wallColumns={wallColumns} totalProjects={allProjects.length}>
        {heroCopy}
      </HeroWallStage>
      <div className="hero-bottom">
        <span>Good ideas, made clear.</span>
        <a href="#about">Scroll to explore <span className="scroll-dot" aria-hidden="true">↓</span></a>
      </div>
    </section>
  );
}

function About() {
  return (
    <section className="section about" id="about">
      <AboutWorldMap />
      <div className="section-top"><Eyebrow>About Me</Eyebrow><SectionHeading number="02">Ideas across<br /><em>disciplines.</em></SectionHeading></div>
      <div className="about-body">
        <figure className="about-portrait">
          <div className="about-portrait-frame">
            <img
              src="/about-portrait.jpg"
              alt="Shao Shiuan (Lucy) Wang outdoors beside a waterfall"
              width={1179}
              height={1212}
              loading="lazy"
            />
            <details className="about-role-disclosure">
              <summary aria-label="Show Lucy’s four professional roles"><span aria-hidden="true">+</span></summary>
              <div className="about-role-popover"><span>Areas of expertise</span><ul>
                <li>Graphic Designer</li><li>Content Creator</li><li>Social Media Executive</li><li>Digital Marketing</li>
              </ul></div>
            </details>
          </div>
          <figcaption>Shao Shiuan (Lucy) Wang</figcaption>
        </figure>
        <div className="about-text">
          <p className="about-origin"><span>Taiwan roots.</span><span>Ireland based.</span><span>Ideas in motion.</span></p>
          <p className="about-coordinates">Dublin, Ireland / 53.35° N · 6.26° W</p>
          <p className="large-copy">I’m Shao Shiuan Wang, also known as Lucy.</p>
          <p>I’m an independent multidisciplinary creative based in Dublin, Ireland. My work connects graphic design and visual identity with content creation, video production, social media management, and digital marketing.</p>
          <p>I studied Art and Design in Taiwan, completed an exchange in Quebec, and have worked with teams and clients across Taiwan, Canada, and the United States.</p>
          <p>I’m currently studying a postgraduate diploma in Management and Marketing at TU Dublin (TUD), building on years of hands-on creative work.</p>
          <a className="text-link" href={linkedinUrl} target="_blank" rel="noreferrer">Connect on LinkedIn <Arrow diagonal /></a>
        </div>
      </div>
    </section>
  );
}

function Work({ cmsProjects = [], collabViewCounts = {} }) {
  const cmsSlugs = new Set(cmsProjects.map((project) => project.slug));
  const remainingLegacy = projects.filter((project) => !cmsSlugs.has(project.slug)).map((project, index) => ({
    ...project,
    n: project.n,
    url: project.url || null,
    external: typeof project.external === "boolean" ? project.external : Boolean(project.url && /^https?:\/\//i.test(project.url)),
    media_ratio: project.media_ratio || (index % 3 === 1 ? "portrait" : index % 3 === 2 ? "square" : "landscape"),
  }));
  const managedProjects = cmsProjects.map((project, index) => {
    const legacy = projects.find((item) => item.slug === project.slug);
    return {
      ...project,
      cms: true,
      n: String(index + 1).padStart(2, "0"),
      client: project.client || "Independent project",
      period: project.project_date || "",
      discipline_label: legacy?.discipline_label || legacy?.category || project.category.replaceAll("-", " / "),
      graphic: legacy?.graphic || project.category.replaceAll("-", " / ").toUpperCase(),
      theme: legacy?.theme || "cms",
      categories: project.categories?.length ? project.categories : [project.category],
      cover_url: project.cover_url || legacy?.cover_url,
      cover_url_light: project.cover_url_light || legacy?.cover_url_light,
      cover_position: project.cover_position || legacy?.cover_position,
      modal_cover_url: project.modal_cover_url || legacy?.modal_cover_url,
      video_files: project.video_file_urls || [],
      external_videos: project.video_urls || project.external_videos || (project.video_url ? [project.video_url] : []),
      media_ratio: project.media_ratio || "landscape",
    };
  });
  const allProjects = [];
  const legacyQueue = [...remainingLegacy];
  const managedQueue = [...managedProjects];
  while (legacyQueue.length || managedQueue.length) {
    if (legacyQueue.length) allProjects.push(legacyQueue.shift());
    if (managedQueue.length) allProjects.push(managedQueue.shift());
  }
  return (
    <section className="section work" id="work">
      <div className="work-heading">
        <div><Eyebrow>Portfolio / Multidisciplinary work</Eyebrow><SectionHeading number="01">Selected<br /><em>works.</em></SectionHeading></div>
        <div className="work-summary"><p>Visual identities, graphic design, campaigns, social content and video, brought together in one creative practice.</p><span className="portfolio-disciplines">{portfolioCategories.map((category) => category.label).join(" / ")}</span></div>
      </div>
      <Suspense fallback={null}>
        <PortfolioGrid projects={allProjects} collabViewCounts={collabViewCounts} />
      </Suspense>
    </section>
  );
}

function Experience() {
  return (
    <section className="section experience" id="experience">
      <div className="section-top"><Eyebrow>Professional experience</Eyebrow><SectionHeading number="03">Different places.<br /><em>One practice.</em></SectionHeading></div>
      <div className="experience-list">
        {experience.map((item) => (
          <article className="experience-row" key={item.company}>
            <span className="exp-date">{item.dates}</span>
            <div><h3>{item.role}</h3><p className="exp-place">{item.company}</p></div>
            <p className="exp-desc">{item.location}</p>
          </article>
        ))}
      </div>
      <div className="additional-experience"><span>Additional Ireland experience</span><strong>Bookseller / Kilmainham Gaol, Dublin</strong><span>Dublin / Sep 2023 - Feb 2026</span></div>
    </section>
  );
}

function Education() {
  return (
    <section className="section education" id="education">
      <div className="section-top"><Eyebrow>Education</Eyebrow><SectionHeading number="04">Learning<br /><em>in motion.</em></SectionHeading></div>
      <div className="education-list">
        {education.map((item) => (
          <article className="education-row" key={item.school}>
            <span className="education-date">{item.dates}</span>
            <div><h3>{item.qualification}</h3><p>{item.school}</p></div>
            <span className="education-note">{item.note}</span>
          </article>
        ))}
      </div>
    </section>
  );
}

function Skills() {
  return (
    <section className="section skills" id="skills">
      <div className="section-top"><Eyebrow>Tools &amp; skills</Eyebrow><SectionHeading number="05">A versatile<br /><em>toolkit.</em></SectionHeading></div>
      <div className="skills-body">
        {skillGroups.map((group, index) => (
          <div className="skill" key={group.title}><span>0{index + 1}</span><strong>{group.title}</strong><p>{group.tools}</p></div>
        ))}
      </div>
    </section>
  );
}

function Content() {
  return (
    <section className="content-band" id="creator">
      <div className="content-mark" aria-hidden="true">↗</div>
      <div>
        <Eyebrow>Creator work</Eyebrow>
        <h2>Stories<br />that <em>travel.</em></h2>
        <p>I founded and produce <span translate="no">Lucy Heading to The World</span>, a YouTube channel made end-to-end. I also create and edit short-form video for social platforms.</p>
        <div className="social-links">
          <Link href="/youtube">Watch my videos <Arrow /></Link>
          <a href={youtubeUrl} target="_blank" rel="noreferrer">YouTube channel <Arrow diagonal /></a>
          <a href={instagramUrl} target="_blank" rel="noreferrer">Instagram <Arrow diagonal /></a>
          <a href={facebookUrl} target="_blank" rel="noreferrer">Facebook <Arrow diagonal /></a>
        </div>
      </div>
      <div className="content-stat"><span>YouTube audience</span><strong>9K+</strong><span>Subscribers</span><hr /><span>Short-form video</span><strong>7M+</strong><span>Views on one Instagram Reel</span></div>
    </section>
  );
}

function Contact() {
  return (
    <footer className="contact" id="contact">
      <Eyebrow>Based in Dublin / Open to design and content roles</Eyebrow>
      <div className="contact-hero-row">
        <h2>Let’s make<br /><em>it matter.</em></h2>
        <a className="contact-email" href={"mailto:" + email}>
          <span className="contact-pulse-dot" aria-hidden="true" />
          {email} <Arrow diagonal />
        </a>
      </div>
      <div className="contact-bottom">
        <CvDownloadLink className="resume-link">Download CV <span>PDF / Updated 2026</span><Arrow /></CvDownloadLink>
        <div className="footer-social">
          <a href={linkedinUrl} target="_blank" rel="noreferrer">LinkedIn <Arrow diagonal /></a>
          <a href={youtubeUrl} target="_blank" rel="noreferrer">YouTube <Arrow diagonal /></a>
          <a href="#home">Top <span aria-hidden="true" className="arrow">↑</span></a>
        </div>
        <p>© 2026 <span translate="no">LUCY PORTFOLIO®</span> — Shao Shiuan Wang. All rights reserved.</p>
      </div>
      <p className="copyright-notice">
        All original designs, illustrations, photography, and videos are © 2026 Shao Shiuan (Lucy) Wang and may not be reproduced or redistributed without prior written permission.
        <br />
        Client logos, trademarks, and brand assets remain the property of their respective owners and are presented solely for portfolio demonstration.
      </p>
      <a className="back-top" href="#home">Back to top <span aria-hidden="true">↑</span></a>
    </footer>
  );
}

export default async function Home() {
  const [cmsProjects, collabViewCounts] = await Promise.all([
    getPublishedProjects(),
    resolveBrandCollabViewCounts(featuredBrandCollaborations),
  ]);
  return (
    <div className="page-shell min-h-screen">
      <Header />
      <main id="main-content">
        <Hero cmsProjects={cmsProjects} />
        <Work cmsProjects={cmsProjects} collabViewCounts={collabViewCounts} />
        <About />
        <Experience />
        <Education />
        <Skills />
        <Content />
      </main>
      <Contact />
    </div>
  );
}
