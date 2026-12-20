import { pageMetadata } from "@/lib/page-metadata";
import Image from "next/image";
import Link from "next/link";
import ResponsivePicture from "@/components/ResponsivePicture";
import { ArrowRight, BookOpen, Sparkles } from "lucide-react";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata = pageMetadata(
  "About Kerygma Path — A Christian Passion Project",
  "Discover the personal Christian passion project behind Journey with Jesus, created to glorify the Lord Jesus Christ and share the Gospel through animation.",
  "/company/",
);

export default function CompanyPage() {
  return (
    <main className="kerygma-company" id="main-content">
      <section aria-labelledby="studio-title" className="kerygma-company-hero">
        <div aria-hidden="true" className="kerygma-company-hero-art">
          <picture>
            <source media="(max-width: 700px)" srcSet={`${basePath}/images/kerygma-studio-mobile-hero.webp`} />
          <Image
            alt=""
            className="kerygma-company-hero-image"
            fill
            priority
            sizes="(max-width: 800px) 100vw, 52vw"
            src={`${basePath}/images/kerygma-studio-desktop-hero.webp`}
            unoptimized
          />
          </picture>
        </div>
        <div aria-hidden="true" className="kerygma-company-hero-shade" />
        <div className="kerygma-company-hero-content">
          <p className="kerygma-eyebrow"><span /> About Kerygma Path</p>
          <h1 id="studio-title">
            Faithful to the Word.<br />
            <em>To the glory of Jesus Christ.</em>
          </h1>
          <p className="kerygma-company-lead">
            Kerygma Path is a personal Christian passion project started by Eric Oberhausen out of his love for the Lord Jesus Christ and desire to share the Gospel through animation.
          </p>
          <p className="kerygma-company-supporting">
            Eric pursues this as a creative hobby, using AI-assisted tools to explore biblical storytelling. Our hope is that these stories encourage people to turn to Scripture and know Jesus Christ.
          </p>
          <div className="kerygma-hero-actions">
            <Link className="kerygma-button kerygma-button-gold" href="/projects/journey-with-jesus/">
              <span>Explore Our Project</span><ArrowRight aria-hidden="true" size={18} />
            </Link>
            <a className="kerygma-text-link" href="#our-approach">How we create</a>
                      <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
                    <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
        <p className="kerygma-hero-caption">Scripture · Story · AI-assisted animation</p>
      </section>

      <section aria-labelledby="mission-title" className="kerygma-mission-section" id="our-approach">
        <div className="kerygma-section-inner">
          <div className="kerygma-section-heading">
            <p className="kerygma-eyebrow"><span /> Our purpose</p>
            <h2 id="mission-title">Stories can help the message <em>reach the heart.</em></h2>
                      <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
          <div className="kerygma-mission-copy">
            <p>
              Our aim is to share the Gospel of Jesus Christ through animated stories that are thoughtful, moving, and grounded in Scripture.
            </p>
            <p>
              We believe modern creative tools—including AI—can open new ways to bring biblical stories to the screen. The tools serve the storytelling; the Gospel remains at the center.
            </p>
                      <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
                    <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
      </section>

      <section aria-labelledby="approach-title" className="kerygma-principles-section">
        <div className="kerygma-section-inner">
          <div className="kerygma-section-heading kerygma-section-heading-centered">
            <p className="kerygma-eyebrow"><span /> Our creative process</p>
            <h2 id="approach-title">From Scripture to <em>screen.</em></h2>
                      <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
          <div className="kerygma-principles-grid">
            <article className="kerygma-principle-card">
              <span className="kerygma-principle-number">01</span>
              <BookOpen aria-hidden="true" size={24} strokeWidth={1.4} />
              <h3>Story rooted in Scripture</h3>
              <p>Each story begins with the biblical passage and its message.</p>
            </article>
            <article className="kerygma-principle-card">
              <span className="kerygma-principle-number">02</span>
              <Sparkles aria-hidden="true" size={24} strokeWidth={1.4} />
              <h3>Visual development</h3>
              <p>We explore characters, settings and visual ideas as we learn and create.</p>
            </article>
            <article className="kerygma-principle-card">
              <span className="kerygma-principle-number">03</span>
              <ArrowRight aria-hidden="true" size={24} strokeWidth={1.4} />
              <h3>AI-assisted animation</h3>
              <p>AI and digital tools help bring each visual direction to the screen.</p>
            </article>
                      <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
                    <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
      </section>

      <section aria-labelledby="project-title" className="kerygma-project-section">
        <div className="kerygma-project-inner">
          <div className="kerygma-project-copy">
            <p className="kerygma-eyebrow"><span /> Our passion project</p>
            <h2 id="project-title">Journey with <em>Jesus</em></h2>
            <p>
              An animated journey through the life, teachings, miracles, sacrifice and resurrection of Jesus Christ. Journey with Jesus is the creative work at the heart of Kerygma Path.
            </p>
            <Link className="kerygma-button kerygma-button-outline" href="/projects/journey-with-jesus/">
              <span>Discover the Project</span><ArrowRight aria-hidden="true" size={18} />
            </Link>
            <Link className="kerygma-project-secondary" href="/media/">Visit the media page</Link>
                      <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
          <div className="kerygma-project-art">
            <ResponsivePicture
              alt="Jesus welcomes a young man in a navy cap and jacket, gesturing toward a sunlit city and mountain valley."
              className="kerygma-project-image"
              fallbackSrc={`${basePath}/images/earthly-jc-eric-mid-section-1024.webp`}
              fill
              loading="lazy"
              pictureClassName="responsive-picture-fill"
              sizes="(max-width: 900px) 100vw, 50vw"
              webpSources={[512, 768, 1024, 1440, 1920].map((width) => ({
                src: `${basePath}/images/earthly-jc-eric-mid-section-${width}.webp`,
                width,
              }))}
            />
            <span aria-hidden="true" className="kerygma-project-art-frame" />
                      <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
                    <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
      </section>

      <section aria-labelledby="team-title" className="kerygma-team-invitation">
        <div className="kerygma-section-inner kerygma-team-invitation-inner">
          <div>
            <p className="kerygma-eyebrow"><span /> The people behind the work</p>
            <h2 id="team-title">A shared love for Christ. <em>A message worth sharing.</em></h2>
                      <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
          <Link className="kerygma-button kerygma-button-gold" href="/team/">
            <span>Meet the Team</span><ArrowRight aria-hidden="true" size={18} />
          </Link>
                    <a className="kerygma-button kerygma-button-outline" href="https://www.givesendgo.com/for-the-gospel-of-jesus-christ?s=AuJQBMjk" target="_blank" rel="noopener noreferrer">
              <span>Support the Project</span>
            </a>
          </div>
      </section>
    </main>
  );
}
