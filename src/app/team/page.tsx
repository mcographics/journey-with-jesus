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
    role: "Editor & Digital Platform Lead",
    bio: "Kenneth Salmon serves as Editor & Digital Platform Lead for Kerygma Path. He designed and built the website and oversees content editing, ongoing platform development, maintenance, and digital operations.",
    role_fr: "Rédacteur et responsable de la plateforme numérique",
    bio_fr: "Kenneth Salmon est rédacteur et responsable de la plateforme numérique de Kerygma Path. Il a conçu et développé le site Web et supervise la révision du contenu, le développement continu de la plateforme, la maintenance et les opérations numériques.",
    role_es: "Editor y responsable de la plataforma digital",
    bio_es: "Kenneth Salmon es editor y responsable de la plataforma digital de Kerygma Path. Diseñó y desarrolló el sitio web y supervisa la edición de contenido, el desarrollo continuo de la plataforma, el mantenimiento y las operaciones digitales.",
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
