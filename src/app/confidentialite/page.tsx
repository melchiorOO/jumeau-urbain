import type { Metadata } from "next";
import { PageInfo } from "@/composants/PageInfo";

export const metadata: Metadata = { title: "Confidentialité" };

export default function Confidentialite() {
  return (
    <PageInfo titre="Confidentialité" chapeau="Ce que le prototype garde quand vous signalez un problème, et pourquoi." mention="Version de travail, à faire valider">
      <h2>Ce qui est enregistré</h2>
      <ul>
        <li><strong>La photo</strong>, après floutage des visages sur votre téléphone. Les informations cachées du fichier (EXIF : appareil, date, position) sont retirées avant l&apos;enregistrement.</li>
        <li><strong>Vos quelques mots</strong>, affichés tels quels, jamais interprétés comme une consigne.</li>
        <li><strong>La position</strong> du problème, celle que vous avez validée sur la carte.</li>
        <li><strong>Un identifiant tiré au hasard</strong>, gardé dans votre navigateur, pour éviter qu&apos;un même incident soit resignalé plus d&apos;une fois par 24 h. Il ne dit pas qui vous êtes.</li>
        <li><strong>Un e-mail ou un téléphone</strong>, seulement si vous demandez à être prévenu. Il sert au suivi et n&apos;apparaît dans aucun export.</li>
      </ul>
      <p>Aucun compte n&apos;est demandé pour signaler. Votre adresse IP n&apos;est pas utilisée pour vous reconnaître.</p>

      <h2>Qui voit quoi</h2>
      <ul>
        <li>Il n&apos;y a pas de carte publique : seuls les agents et la mairie voient les incidents.</li>
        <li>Les photos hors sujet et les demandes relevant de la police sont mises à part, avec un accès réservé à la mairie.</li>
      </ul>

      <h2>Analyse par une IA</h2>
      <p>Si la mairie branche un service d&apos;IA (Gemini ou Mistral), la photo floutée lui est envoyée pour reconnaître le type de problème. Si le floutage n&apos;a pas pu se faire sur votre téléphone, la photo n&apos;est envoyée à aucune IA extérieure. Le floutage automatique peut manquer un visage ; les plaques d&apos;immatriculation se masquent à la main avant l&apos;envoi.</p>

      <h2>Durée de conservation</h2>
      <p>Pas encore fixée dans ce prototype : elle sera décidée avec la mairie, y compris pour les photos mises à part.</p>
    </PageInfo>
  );
}
