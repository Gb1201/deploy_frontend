import {
  Trophy, Target, HandHelping, Telescope, Flame, Sparkles, PawPrint, Medal,
  ShieldCheck, Rocket, Snowflake, Sprout, Cog, Goal, Flag, ClipboardCheck,
  UserCheck, Zap, Crown,
} from "lucide-react";

// Chave → ícone Lucide. As chaves são as mesmas usadas em stats.js (campo `icone`).
const ICONES = {
  trofeu: Trophy,
  alvo: Target,
  garcom: HandHelping,
  faro: Telescope,
  chamas: Flame,
  perfeita: Sparkles,
  zebra: PawPrint,
  craque: Medal,
  retranca: ShieldCheck,
  foguete: Rocket,
  gelo: Snowflake,
  base: Sprout,
  engrenagem: Cog,
  gol: Goal,
  jogos: Flag,
  palpites: ClipboardCheck,
  autores: UserCheck,
  pontos: Zap,
  coroa: Crown,
};

// Cada tom define o degradê da "medalha" e o brilho em volta.
// Classes: .tone-gold .tone-red .tone-green .tone-violet .tone-blue .tone-silver .tone-bronze
export function StatIcon({ name, size = 28, tone = "gold", className = "", animate = true }) {
  const Icon = ICONES[name] || Trophy;
  return (
    <span
      className={`st-ico tone-${tone} ico-${name} ${animate ? "is-anim" : ""} ${className}`}
      style={{ "--sz": `${size}px` }}
      aria-hidden="true"
    >
      <Icon strokeWidth={2.2} />
    </span>
  );
}

// Ícone "solto" (sem a medalha), para usar dentro de chips e tags.
export function InlineIcon({ name, size = 13, color, style }) {
  const Icon = ICONES[name] || Trophy;
  return <Icon size={size} strokeWidth={2.4} color={color} style={{ flexShrink: 0, ...style }} aria-hidden="true" />;
}

// Medalhas de pódio (1º, 2º, 3º) em ouro/prata/bronze.
export function PodiumMedal({ pos, size = 15 }) {
  const cor = ["var(--gold)", "var(--silver)", "var(--bronze)"][pos - 1];
  return <Medal size={size} strokeWidth={2.4} color={cor} fill={cor} fillOpacity={0.22} aria-hidden="true" />;
}