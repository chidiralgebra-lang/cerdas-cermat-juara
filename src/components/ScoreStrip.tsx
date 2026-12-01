import React from 'react';
import { Team } from '../types/game';
import { TEAM_COLOR_STYLES } from '../data/defaultData';

interface ScoreStripProps {
  teams: Team[];
  highlightTeamId?: string | null;
  roundKey: 'round1' | 'round2' | 'round3';
  compact?: boolean;
}

const ROUND_LABELS: Record<'round1' | 'round2' | 'round3', string> = {
  round1: 'Skor Babak 1',
  round2: 'Skor Babak 2',
  round3: 'Skor Babak 3',
};

export const ScoreStrip: React.FC<ScoreStripProps> = ({
  teams,
  highlightTeamId,
  roundKey,
  compact = false,
}) => {
  const roundLabel = ROUND_LABELS[roundKey];

  return (
    <div
      className={`grid ${compact ? 'gap-2' : 'gap-3'}`}
      style={{ gridTemplateColumns: `repeat(${teams.length}, minmax(0, 1fr))` }}
    >
      {teams.map((team, idx) => {
        const roundScore = team.scores[roundKey];
        const style = TEAM_COLOR_STYLES[team.color];
        const isHighlighted = highlightTeamId === team.id;

        return (
          <div
            key={team.id}
            className={`rounded-xl border transition-all duration-150 ${
              compact ? 'px-3 py-2' : 'px-4 py-3'
            } ${
              isHighlighted
                ? `${style.border} ${style.bgSoft} ring-1 ${style.ring}`
                : 'border-slate-800 bg-[#0E182B]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400 leading-none">
                  Tim {idx + 1} · {roundLabel}
                </p>
                <p
                  className={`mt-1 truncate font-bold text-slate-100 leading-tight ${
                    compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
                  }`}
                >
                  {team.name}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p
                  className={`font-mono-num font-bold leading-none ${style.text} ${
                    compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                  }`}
                >
                  {roundScore}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
