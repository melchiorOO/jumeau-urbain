import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, Check } from "lucide-react";
import { Logo } from "@/composants/Logo";
import { PiedDePage } from "@/composants/PiedDePage";
import { PlanAix } from "./accueil/PlanAix";
import { FormulaireSuivi } from "./accueil/FormulaireSuivi";
import { Installer } from "./accueil/Installer";
import { NOM_PRODUIT } from "@/config/produit";
import "./accueil/accueil.css";

export const metadata: Metadata = {
  title: { absolute: `${NOM_PRODUIT} : signaler un problème dans la rue` },
  description: "Une photo suffit pour signaler un problème dans la rue, depuis le navigateur, sans compte ni application.",
};

// Page d'accueil du site. Les espaces gardent leur adresse directe : /signaler, /agent, /mairie.
export default function Accueil() {
  return (
    <>
      <header className="bg-[#261c52] px-4 py-3 sm:px-6"><Logo titre={NOM_PRODUIT} surFond="sombre" className="h-8" /></header>
      <main className="flex-1">
        <section className="relative overflow-hidden bg-[#261c52] lg:min-h-[min(720px,calc(100svh-66px))]">
          <div className="relative z-10 mx-auto flex max-w-[75rem] flex-col px-4 pt-10 pb-8 sm:px-6 sm:pt-16 lg:min-h-[inherit] lg:justify-center lg:py-20">
            <h1 className="text-creme text-[2.6rem] leading-[1.02] tracking-[-0.02em] sm:text-6xl lg:text-7xl">
              <span className="block">Vous signalez.</span> <span className="block text-corail">On répare.</span>
            </h1>
            <p className="mt-5 max-w-[34ch] text-lg text-creme/85 sm:text-xl">Un problème dans la rue ? Une photo suffit, depuis votre navigateur, sans compte et sans rien installer.</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link href="/signaler" className="bouton bg-corail text-texte hover:bg-[#edb63f] focus-visible:outline-creme px-7 py-4 text-lg"><Camera aria-hidden size={22} /> Signaler un problème</Link>
              <a href="#suivre" className="bouton bg-dock-2 px-7 py-4 text-lg text-white hover:bg-marine focus-visible:outline-creme">Suivre un signalement</a>
            </div>
          </div>
          <div className="relative h-[430px] sm:h-[520px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[66%]">
            <PlanAix cadre={[620, 90, 760, 860]} repere={72} trajet anime nuit className="h-full w-full lg:hidden" />
            <PlanAix cadre={[380, 0, 1100, 1000]} repere={62} trajet anime nuit className="hidden h-full w-full lg:block" />
            <div aria-hidden className="absolute inset-0 bg-linear-to-b from-[#261c52] to-transparent to-25% lg:bg-linear-to-r lg:to-32%" />
            <p className="absolute right-3 bottom-3 rounded-full bg-[#261c52]/85 px-3 py-1 text-xs text-creme">Exemple fictif sur les rues d&apos;Aix · © OpenStreetMap</p>
          </div>
        </section>

        <section id="fonctionnement" className="scroll-mt-4 bg-white px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl tracking-[-0.01em] sm:text-4xl">De la photo à la réparation</h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-6">
              <Etape titre="Vous photographiez" texte="Les visages sont floutés sur votre téléphone, avant l'envoi.">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/exemples/nid-de-poule.svg" alt="" width={640} height={480} className="h-full w-full object-cover" />
              </Etape>
              <Etape titre="L'IA propose, vous confirmez" texte="Elle reconnaît le type de problème. Vous vérifiez le lieu.">
                <PlanAix cadre={[534, 73, 360, 270]} repere={44} arrets={1} className="h-full w-full" />
                <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-[14px] bg-white p-2 pl-3.5 text-sm font-semibold shadow-moyenne">
                  Chaussée abîmée ? <span className="rounded-full bg-marine px-3.5 py-1.5 text-white">Oui</span>
                </span>
              </Etape>
              <Etape titre="Vous suivez la réparation" texte="Un code vous donne l'avancement, jusqu'à la fin.">
                <span className="flex h-full flex-col justify-center gap-4 bg-white px-7 font-semibold">
                  {["Enregistré", "Intervention prévue", "Pris en charge", "Réparé"].map((e, i) => (
                    <span key={e} className={`flex items-center gap-3 ${i > 1 ? "font-normal text-texte-2" : ""}`}>
                      <span className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${i > 1 ? "border-bordure" : "border-correct bg-correct text-white"}`}>{i < 2 && <Check size={15} strokeWidth={3} />}</span>
                      {e}
                    </span>
                  ))}
                </span>
              </Etape>
            </ol>
            <p className="mt-10 max-w-[65ch] text-sm text-texte-2">Prototype : tant qu&apos;aucune IA n&apos;est branchée, l&apos;analyse est simulée et l&apos;écran le précise.</p>
          </div>
        </section>

        <section className="bg-corail-pale px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto grid max-w-6xl gap-12 md:grid-cols-2 md:gap-16">
            <div id="suivre" className="scroll-mt-8">
              <h2 className="text-2xl sm:text-3xl">Où en est votre signalement ?</h2>
              <div className="mt-6"><FormulaireSuivi /></div>
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl">Une icône, si vous voulez</h2>
              <div className="mt-6 flex items-start gap-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icone.svg" alt="" width={64} height={64} className="shrink-0 rounded-[14px]" />
                <div>
                  <p className="mb-3">Le site suffit. Pour y revenir plus vite, ajoutez-le à votre écran d&apos;accueil.</p>
                  <Installer />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="ville" className="scroll-mt-4 bg-corail px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl tracking-[-0.01em] sm:text-4xl">Côté ville</h2>
            <p className="mt-3 max-w-[50ch] text-lg text-texte">Les mêmes signalements arrivent sur la carte des agents et de la mairie. Accès par code.</p>
            <div className="mt-10 grid gap-5 md:grid-cols-2">
              <Espace lien="/agent" titre="Agent" texte="Sa tournée du jour, le guidage, puis la photo une fois réparé.">
                <PlanAix cadre={[560, 70, 900, 506]} repere={62} arrets={3} trajet className="h-full w-full" />
              </Espace>
              <Espace lien="/mairie" titre="Mairie" texte="Quoi réparer d'abord, dans quel ordre, et pourquoi.">
                <PlanAix cadre={[0, 62, 1600, 900]} repere={104} className="h-full w-full" />
              </Espace>
            </div>
          </div>
        </section>
      </main>
      <PiedDePage />
    </>
  );
}

function Etape({ titre, texte, children }: { titre: string; texte: string; children: React.ReactNode }) {
  return (
    <li>
      <div aria-hidden className="relative aspect-[4/3] overflow-hidden rounded-[18px] shadow-moyenne">{children}</div>
      <h3 className="mt-5 text-xl">{titre}</h3>
      <p className="mt-1.5 max-w-[38ch] text-texte-2">{texte}</p>
    </li>
  );
}

function Espace({ lien, titre, texte, children }: { lien: string; titre: string; texte: string; children: React.ReactNode }) {
  return (
    <Link href={lien} className="group block overflow-hidden rounded-[18px] bg-dock">
      <div className="aspect-[16/9] overflow-hidden">{children}</div>
      <div className="flex items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <h3 className="text-xl text-white">{titre}</h3>
          <p className="mt-1 text-white/75">{texte}</p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-corail text-marine-fonce transition-transform duration-300 ease-[var(--courbe-douce)] group-hover:translate-x-1"><ArrowRight aria-hidden size={20} /></span>
      </div>
    </Link>
  );
}
