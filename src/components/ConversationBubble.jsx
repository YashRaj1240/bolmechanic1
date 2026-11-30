'use client';

import { Volume2, Mic, Wrench, Info, Cpu, Car, User, Receipt } from 'lucide-react';

function EntityChips({ intent }) {
  if (!intent) return null;
  const chips = [];

  if (intent.vehicle) {
    const label = `${intent.vehicle.brand || ''} ${intent.vehicle.name}${intent.vehicle.fuel ? ` (${intent.vehicle.fuel})` : ''}`.trim();
    chips.push({ icon: Car, label, tone: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/25' });
  }
  if (intent.dtcCode) {
    chips.push({ icon: Cpu, label: `OBD ${intent.dtcCode}`, tone: 'text-orange-300 bg-orange-500/10 border-orange-500/25' });
  }
  if (intent.reading) {
    chips.push({
      icon: Cpu,
      label: `Reading: ${intent.reading.value} ${intent.reading.unit}`,
      tone: 'text-amber-300 bg-amber-500/10 border-amber-500/25',
    });
  }
  if (intent.customer) {
    chips.push({ icon: User, label: `Customer: ${intent.customer}`, tone: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25' });
  }
  if (intent.items && intent.items.length > 0) {
    chips.push({
      icon: Receipt,
      label: `${intent.items.length} Billing Item${intent.items.length > 1 ? 's' : ''}`,
      tone: 'text-violet-300 bg-violet-500/10 border-violet-500/25',
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-white/10" translate="no">
      {chips.map((chip, idx) => {
        const Icon = chip.icon;
        return (
          <span
            key={`chip-${idx}-${chip.label}`}
            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border ${chip.tone}`}
          >
            <Icon className="w-3 h-3 flex-shrink-0" />
            <span>{chip.label}</span>
          </span>
        );
      })}
    </div>
  );
}

export default function ConversationBubble({ message, onReplay }) {
  const isUser = message.sender === 'user';
  const isSystem = message.sender === 'system';

  if (isSystem) {
    return (
      <div className="flex justify-center my-2 fade-in" translate="no">
        <div className="inline-flex items-center gap-1.5 text-slate-300 text-xs bg-slate-900/90 border border-white/10 px-3 py-1.5 rounded-full">
          <Info className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
          <span>{message.text}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3 slide-up`} translate="no">
      <div
        className={`max-w-[88%] sm:max-w-[82%] rounded-2xl px-4 py-3 shadow-md ${
          isUser
            ? 'bg-gradient-to-br from-orange-500/15 to-amber-500/10 border border-orange-500/30 rounded-br-sm'
            : 'bg-[#121722] border border-white/10 rounded-bl-sm'
        }`}
      >
        <div className="flex items-center justify-between gap-4 mb-1.5">
          <div
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase ${
              isUser ? 'text-orange-400' : 'text-cyan-400'
            }`}
          >
            {isUser ? (
              <span className="inline-flex items-center gap-1">
                <Mic className="w-3 h-3 flex-shrink-0" />
                <span>Mechanic Voice</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Wrench className="w-3 h-3 flex-shrink-0" />
                <span>BolMechanic Copilot</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isUser && onReplay && (
              <button
                type="button"
                onClick={() => onReplay(message.text, message.lang || 'hi')}
                title="Speak aloud again"
                className="text-slate-400 hover:text-cyan-300 transition-colors p-0.5"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="text-[10px] text-slate-500 tabular-nums">
              {new Date(message.timestamp).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        </div>

        <p className="text-[14px] text-slate-100 leading-relaxed whitespace-pre-wrap">
          <span>{message.text}</span>
        </p>

        {isUser && <EntityChips intent={message.intent} />}
      </div>
    </div>
  );
}
