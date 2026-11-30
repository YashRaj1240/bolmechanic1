'use client';

import { AlertTriangle, CheckCircle2, Gauge, Wrench, Zap, Volume2 } from 'lucide-react';

function MultimeterGauge({ step, lastReading }) {
  if (!step?.normalRange) return null;
  const { min, max } = step.normalRange;
  const spanMax = Math.max(max * 1.4, lastReading ? lastReading.value * 1.2 : max * 1.4, 1);
  const greenStart = Math.max(0, Math.min(100, (min / spanMax) * 100));
  const greenWidth = Math.max(5, Math.min(100 - greenStart, ((max - min) / spanMax) * 100));

  const readingPct = lastReading
    ? Math.max(2, Math.min(98, (lastReading.value / spanMax) * 100))
    : null;
  const isNormal = lastReading ? lastReading.value >= min && lastReading.value <= max : null;

  return (
    <div className="mt-3 p-3 rounded-xl bg-[#090c12] border border-white/10">
      <div className="flex items-center justify-between mb-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-400 uppercase tracking-wider">
          <Gauge className="w-3.5 h-3.5" /> Multimeter Reference
        </span>
        <span className="text-[11px] font-mono text-slate-300 tabular-nums">
          Target: {min}–{max} {step.unit}
        </span>
      </div>

      {/* Range bar */}
      <div className="relative h-3 rounded-full bg-slate-800 overflow-visible my-2">
        <div
          className="absolute top-0 bottom-0 rounded-full bg-emerald-500/40 border border-emerald-400/60"
          style={{ left: `${greenStart}%`, width: `${greenWidth}%` }}
        />
        {readingPct !== null && (
          <div
            className={`absolute -top-1 w-3 h-5 rounded-sm border border-white shadow-lg transition-all duration-300 ${
              isNormal ? 'bg-emerald-400' : 'bg-red-500'
            }`}
            style={{ left: `calc(${readingPct}% - 6px)` }}
          />
        )}
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono tabular-nums">
        <span>0 {step.unit}</span>
        {lastReading ? (
          <span className={`font-bold ${isNormal ? 'text-emerald-400' : 'text-red-400'}`}>
            Measured: {lastReading.value} {lastReading.unit} ({isNormal ? 'OK' : 'OUT OF RANGE'})
          </span>
        ) : (
          <span>Speak reading to test</span>
        )}
        <span>{spanMax.toFixed(1)} {step.unit}</span>
      </div>
    </div>
  );
}

export default function DiagnosticCard({
  diagnostic,
  currentStep,
  faultOutcome,
  lastReading,
  onStepClick,
  onSpeakStep,
}) {
  if (!diagnostic) return null;

  const severityClass =
    {
      high: 'severity-high',
      medium: 'severity-medium',
      low: 'severity-low',
    }[diagnostic.severity] || 'severity-medium';

  const progressPct = Math.round(((currentStep + 1) / diagnostic.steps.length) * 100);

  return (
    <div className="glass-panel rounded-2xl p-4 slide-up">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-400 font-mono font-bold text-sm">
              {diagnostic.code}
            </span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${severityClass}`}>
              {diagnostic.severity?.toUpperCase()} PRIORITY
            </span>
          </div>
          <h3 className="text-white font-semibold text-sm leading-snug">{diagnostic.title}</h3>
          <p className="text-slate-400 text-xs mt-0.5">{diagnostic.titleEn}</p>
        </div>

        <div className="text-right flex-shrink-0 bg-[#090c12] border border-white/10 rounded-xl px-2.5 py-1.5">
          <p className="text-slate-500 text-[10px] uppercase tracking-wider">Vehicle</p>
          <p className="text-white text-xs font-semibold">{diagnostic.vehicle || 'Workshop Car'}</p>
        </div>
      </div>

      {/* Step Progress */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] mb-1.5">
          <span className="text-slate-400 font-medium">Diagnostic Progress</span>
          <span className="text-orange-400 font-mono tabular-nums">
            Step {Math.min(currentStep + 1, diagnostic.steps.length)} / {diagnostic.steps.length}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Fault Outcome Alert */}
      {faultOutcome && (
        <div className="mt-3 p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-red-400 text-[11px] font-bold uppercase tracking-wider">
              Fault Isolated
            </p>
            <p className="text-slate-100 text-xs mt-0.5">{faultOutcome}</p>
          </div>
        </div>
      )}

      {/* Active Multimeter Gauge */}
      <MultimeterGauge step={diagnostic.steps[currentStep]} lastReading={lastReading} />

      {/* Diagnostic Steps */}
      <div className="space-y-2.5 mt-4">
        <h4 className="text-orange-400 text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5">
          <Wrench className="w-3.5 h-3.5" /> Guided Inspection Steps
        </h4>
        {diagnostic.steps.map((step, index) => {
          const isActive = index === currentStep;
          const isDone = index < currentStep;

          return (
            <div
              key={index}
              onClick={() => onStepClick && onStepClick(index)}
              className={`flex gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                isActive
                  ? 'border-orange-500/50 bg-orange-500/[0.08]'
                  : isDone
                    ? 'border-emerald-500/30 bg-emerald-500/[0.05]'
                    : 'border-white/5 bg-[#090c12]/70 opacity-65 hover:opacity-95'
              }`}
            >
              <div
                className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  isDone
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : isActive
                      ? 'bg-orange-500/20 text-orange-400'
                      : 'bg-slate-800 text-slate-400'
                }`}
              >
                {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : step.step}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p
                    className={`text-xs leading-relaxed ${
                      isActive ? 'text-white font-medium' : isDone ? 'text-emerald-200' : 'text-slate-300'
                    }`}
                  >
                    {diagnostic.lang === 'en' ? step.instructionEn : step.instructionHi}
                  </p>
                  {onSpeakStep && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSpeakStep(
                          diagnostic.lang === 'en' ? step.instructionEn : step.instructionHi,
                          diagnostic.lang
                        );
                      }}
                      title="Read step aloud"
                      className="text-slate-400 hover:text-orange-400 p-0.5 flex-shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {step.normalRange && (
                  <p className="text-[11px] text-cyan-400 mt-1 font-mono">
                    Range: {step.normalRange.min} – {step.normalRange.max} {step.unit}
                  </p>
                )}
                {step.expectedResult && !step.normalRange && (
                  <p className="text-[11px] text-slate-400 mt-1">Target: {step.expectedResult}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Possible Root Causes */}
      {diagnostic.rootCauses && (
        <div className="mt-4 pt-3 border-t border-white/10">
          <h4 className="text-slate-400 text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" /> Likely Root Causes
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {diagnostic.rootCauses.map((cause, i) => (
              <span
                key={i}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-[#090c12] border border-white/10 text-slate-300"
              >
                {cause}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
