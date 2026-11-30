import {
  education,
  email,
  experience,
  instagramUrl,
  linkedinUrl,
  portfolioUrl,
  projects,
  portfolioCategories,
  skillGroups,
  youtubeUrl,
} from "./data";
import { getPublishedProjects } from "../lib/projects";
import PortfolioGrid from "./portfolio-grid";
import ThemeSwitcher from "./theme-switcher";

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
        <a className="wordmark" href="#home" aria-label="LUCY PORTFOLIO home">LUCY PORTFOLIO<span>®</span></a>
        <span className="brand-owner">Creative &amp; Digital Portfolio</span>
      </div>
      <nav aria-label="Main navigation">
        <a href="#work">Work</a>
        <a href="/youtube">Videos</a>
        <a href="#about">About</a>
        <a href="#experience">Experience</a>
        <a href="#education">Education</a>
        <a href="#contact">Contact <Arrow diagonal /></a>
        <ThemeSwitcher />
      </nav>
    </header>
  );
}

function Hero({ cmsProjects = [] }) {
  const managedSlugs = new Set(cmsProjects.map((project) => project.slug));
  const wallProjects = [
    ...cmsProjects.map((project) => ({ ...project, graphic: project.title?.toUpperCase() })),
    ...projects.filter((project) => !managedSlugs.has(project.slug)),
  ].slice(0, 8);
  const wallColumns = Array.from({ length: 4 }, (_, columnIndex) => {
    const offset = wallProjects.length ? columnIndex % wallProjects.length : 0;
    return [...wallProjects.slice(offset), ...wallProjects.slice(0, offset)];
  });

  return (
    <section className="hero" id="home">
      <div className="hero-stage">
        <div className="hero-copy">
          <Eyebrow>Creative &amp; Digital Portfolio / Based in Ireland</Eyebrow>
          <h1>Hi, I'm<br /><em>Lucy.</em></h1>
          <p className="hero-manifesto">I create.<br />I design.<br />I connect.</p>
          <p className="hero-name">Shao Shiuan (Lucy) Wang</p>
          <p className="hero-intro">An independent creative professional based in Dublin, Ireland, working across graphic design, visual identity, content, video, social media, and digital marketing.</p>
          <div className="hero-actions">
            <a className="text-link" href="#work">Explore selected work <Arrow /></a>
            <a className="text-link" href="/shao-shiuan-lucy-wang-cv-2026.pdf" download>Download CV <Arrow /></a>
          </div>
        </div>
        <div className="hero-art" aria-label="A preview of Lucy's selected work">
          <div className="hero-wall-topline"><span>Selected work / {String(wallProjects.length).padStart(2, "0")} projects</span><a href="#work">Explore all projects ↘</a></div>
          <div className="hero-wall" aria-label="Moving preview of selected projects">
            {wallColumns.map((column, columnIndex) => <div className={`hero-wall-lane hero-wall-lane-${columnIndex + 1}`} key={`lane-${columnIndex}`}>
              <div className="hero-wall-track">
                {[0, 1].map((copy) => <div className="hero-wall-sequence" aria-hidden={copy === 1 ? "true" : undefined} key={`sequence-${copy}`}>
                  {column.map((project, projectIndex) => <a className={`hero-wall-tile hero-wall-tile-${projectIndex % 4 + 1} ${project.cover_url ? "has-cover" : ""}`} key={`${copy}-${project.id || project.slug}`} href="#work" tabIndex={copy ? -1 : undefined} aria-label={copy ? undefined : `Explore ${project.title}`}>
                    {project.cover_url ? <img src={project.cover_url} alt="" loading="lazy" /> : <span className="hero-wall-art"><i>{project.client || project.category || "LUCY WANG"}</i><strong>{project.graphic || project.title}</strong><b>{project.n || String(projectIndex + 1).padStart(2, "0")}</b></span>}
                    <span className="hero-wall-title">{project.title}</span>
                  </a>)}
                </div>)}
              </div>
            </div>)}
          </div>
          <div className="art-caption"><span>Ideas across image, story and strategy</span><span>Shao Shiuan (Lucy) Wang</span></div>
        </div>
      </div>
      <div className="hero-role-strip" aria-label="Professional expertise">
        <span className="hero-role-label">Areas of expertise</span>
        <div className="hero-role-track"><span>Graphic Designer <i>✳</i> Content Creator <i>✳</i> Social Media Executive <i>✳</i> Digital Marketing <i>✳</i></span><span aria-hidden="true">Graphic Designer <i>✳</i> Content Creator <i>✳</i> Social Media Executive <i>✳</i> Digital Marketing <i>✳</i></span></div>
      </div>
      <div className="hero-bottom"><span>Good ideas, made clear.</span><a href="#about">Scroll to explore <span className="scroll-dot">↓</span></a></div>
    </section>
  );
}

function About() {
  return (
    <section className="section about" id="about">
      <div className="section-top"><Eyebrow>About Me</Eyebrow><SectionHeading number="02">Ideas across<br /><em>disciplines.</em></SectionHeading></div>
      <div className="about-body">
        <figure className="about-portrait">
          <img src="/about-portrait.jpg" alt="Shao Shiuan (Lucy) Wang outdoors beside a waterfall" />
          <figcaption>Shao Shiuan (Lucy) Wang</figcaption>
          <details className="about-role-disclosure">
            <summary aria-label="Show Lucy’s four professional roles">↗</summary>
            <div className="about-role-popover"><span>Areas of expertise</span><ul>
              <li>Graphic Designer</li><li>Content Creator</li><li>Social Media Executive</li><li>Digital Marketing</li>
            </ul></div>
          </details>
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

function Work({ cmsProjects = [] }) {
  const cmsSlugs = new Set(cmsProjects.map((project) => project.slug));
  const remainingLegacy = projects.filter((project) => !cmsSlugs.has(project.slug)).map((project, index) => ({
    ...project,
    n: project.n,
    url: project.url || portfolioUrl,
    external: true,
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
      category: legacy?.category || project.category.replaceAll("-", " / "),
      graphic: legacy?.graphic || project.category.replaceAll("-", " / ").toUpperCase(),
      theme: legacy?.theme || "cms",
      categories: project.categories?.length ? project.categories : [project.category],
      cover_url: project.cover_url || legacy?.cover_url,
      video_files: project.video_file_urls || [],
    external_videos: project.video_urls || project.external_videos || (project.video_url ? [project.video_url] : []),
      media_ratio: project.media_ratio || "landscape",
    };
  });
  // Alternate the existing case studies with CMS work so video projects aren't
  // visually pushed to the end of an otherwise design-only grid.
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
      <PortfolioGrid projects={allProjects} />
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
            <span className="exp-plus" aria-hidden="true">↗</span>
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
      <div className="section-top"><Eyebrow>Tools and skills</Eyebrow><SectionHeading number="05">A versatile<br /><em>toolkit.</em></SectionHeading></div>
      <div className="skills-body">
        {skillGroups.map((group, index) => (
          <div className="skill" key={group.title}><span>0{index + 1}</span><strong>{group.title}</strong><p>{group.tools}</p><Arrow diagonal /></div>
        ))}
      </div>
    </section>
  );
}

function Content() {
  return (
    <section className="content-band" id="creator">
      <div className="content-mark">↗</div>
      <div>
        <Eyebrow>Creator work</Eyebrow>
        <h2>Stories<br />that <em>travel.</em></h2>
        <p>I founded and produce Lucy Heading to The World, a YouTube channel made end-to-end. I also create and edit short-form video for social platforms.</p>
        <div className="social-links"><a href="/youtube">Watch my videos <Arrow diagonal /></a><a href={youtubeUrl} target="_blank" rel="noreferrer">YouTube channel <Arrow diagonal /></a><a href={instagramUrl} target="_blank" rel="noreferrer">Instagram <Arrow diagonal /></a></div>
      </div>
      <div className="content-stat"><span>YouTube audience</span><strong>9K+</strong><span>Subscribers</span><hr /><span>Short-form video</span><strong>7M+</strong><span>Views on one Instagram Reel</span></div>
    </section>
  );
}

function Contact() {
  return (
    <footer className="contact" id="contact">
      <Eyebrow>Based in Dublin / Open to design and content roles</Eyebrow>
      <h2>Let’s make<br /><em>it matter.</em></h2>
      <a className="contact-email" href={"mailto:" + email}>{email} <Arrow diagonal /></a>
      <div className="contact-bottom">
        <a className="resume-link" href="/shao-shiuan-lucy-wang-cv-2026.pdf" download>Download CV <span>PDF / Updated 2026</span><Arrow /></a>
        <div className="footer-social"><a href={linkedinUrl} target="_blank" rel="noreferrer">LinkedIn <Arrow diagonal /></a><a href={youtubeUrl} target="_blank" rel="noreferrer">YouTube <Arrow diagonal /></a><a href="#home">Top <span aria-hidden="true" className="arrow">↑</span></a></div>
        <p>© 2026 LUCY PORTFOLIO® — By Shao Shiuan Wang</p>
      </div>
      <a className="back-top" href="#home">Back to top ↑</a>
    </footer>
  );
}

export default async function Home() {
  const cmsProjects = await getPublishedProjects();
  return <main className="min-h-screen"><Header /><Hero cmsProjects={cmsProjects} /><Work cmsProjects={cmsProjects} /><About /><Experience /><Education /><Skills /><Content /><Contact /></main>;
}
