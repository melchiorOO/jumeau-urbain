// Dictée vocale du navigateur (Web Speech API). Absente de certains navigateurs et hors https :
// dans ce cas l'écran propose le micro du clavier. Le navigateur peut envoyer le son à son éditeur
// pour le transcrire ; la plateforme, elle, ne reçoit que le texte.
import { useCallback, useEffect, useRef, useState } from "react";

interface Reconnaissance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type Fenetre = Window & { SpeechRecognition?: new () => Reconnaissance; webkitSpeechRecognition?: new () => Reconnaissance };

const constructeur = () => (typeof window === "undefined" || !window.isSecureContext ? undefined : (window as Fenetre).SpeechRecognition ?? (window as Fenetre).webkitSpeechRecognition);

export function useDictee(onTexte: (texte: string) => void) {
  const [ecoute, setEcoute] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [disponible] = useState(() => !!constructeur());
  const en = useRef<Reconnaissance | null>(null);
  useEffect(() => () => en.current?.stop(), []);

  const basculer = useCallback(() => {
    if (en.current) return en.current.stop();
    const C = constructeur();
    if (!C) return;
    const r = new C();
    r.lang = "fr-FR";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => onTexte(Array.from(e.results, (x) => x[0].transcript).join(" "));
    r.onerror = (e) => setErreur(e.error === "not-allowed" ? "Micro refusé. Autorisez-le, ou écrivez." : "La voix n'a pas été comprise. Réessayez, ou écrivez.");
    r.onend = () => {
      en.current = null;
      setEcoute(false);
    };
    en.current = r;
    setErreur(null);
    setEcoute(true);
    r.start();
  }, [onTexte]);

  return { disponible, ecoute, erreur, basculer };
}
