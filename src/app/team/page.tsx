import { pageMetadata } from "@/lib/page-metadata";
import { Sparkles } from "lucide-react";
import { TeamDirectory } from "@/components/TeamDirectory";

export const metadata = pageMetadata(
  "Meet the People Behind Journey with Jesus",
  "Meet the people contributing to Journey with Jesus, a personal Christian animation passion project.",
  "/team/",
);

const fallbackMembers = [
  {
    id: "eric-oberhausen",
    name: "Eric Oberhausen",
    role: "Creator & Animator",
    bio: "Eric Oberhausen created Journey with Jesus as a personal creative hobby to glorify the Lord Jesus Christ and share the Gospel through Scripture-inspired, AI-assisted animation.",
    role_fr: "Créateur et animateur",
    bio_fr: "Eric Oberhausen a créé Journey with Jesus comme loisir créatif personnel pour glorifier le Seigneur Jésus-Christ et partager l’Évangile par une animation inspirée des Écritures et assistée par l’IA.",
    role_es: "Creador y animador",
    bio_es: "Eric Oberhausen creó Journey with Jesus como una afición creativa personal para glorificar al Señor Jesucristo y compartir el Evangelio mediante animación inspirada en las Escrituras y asistida por IA.",
    profile_image_url: null,
    sort_order: 1,
  },
  {
    id: "kenneth-salmon",
    name: "Kenneth Salmon",
    role: "Website Development & Editing",
    bio: "Kenneth Salmon designed and built the Kerygma Path website and contributes to content editing, ongoing website development and maintenance in support of the project.",
    role_fr: "Développement Web et rédaction",
    bio_fr: "Kenneth Salmon a conçu et développé le site Web de Kerygma Path et contribue à la rédaction, au développement et à la maintenance du site pour soutenir le projet.",
    role_es: "Desarrollo web y edición",
    bio_es: "Kenneth Salmon diseñó y desarrolló el sitio web de Kerygma Path y contribuye a la edición de contenidos, el desarrollo y el mantenimiento del sitio para apoyar el proyecto.",
    profile_image_url: null,
    sort_order: 2,
  },
];

export default function TeamPage() {
  return (
    <main className="editorial-page team-page" id="main-content">
      <div className="editorial-container">
        <header className="editorial-heading">
          <p className="editorial-eyebrow"><Sparkles aria-hidden="true" size={15} /> The people behind the project</p>
          <h1>Meet the <em>Team</em></h1>
          <p className="editorial-intro">Meet the people who contribute their creativity and time to this Gospel-centered passion project.</p>
        </header>

        <TeamDirectory fallbackMembers={fallbackMembers} />
        <figure className="team-scripture">
          <blockquote>
            “Whatever you do [whatever your task may be], work from the soul [that is, put in your very best effort], as [something done] for the Lord and not for men,”
          </blockquote>
          <figcaption>Colossians 3:23 <span>(AMP)</span></figcaption>
          <p className="team-scripture-credit">
            Scripture quotations taken from the Amplified® Bible (AMP), Copyright © 2015 by The Lockman Foundation. Used by permission.{" "}
            <a href="https://www.lockman.org/" target="_blank" rel="noopener noreferrer">www.Lockman.org</a>
          </p>
        </figure>
      </div>
    </main>
  );
}
