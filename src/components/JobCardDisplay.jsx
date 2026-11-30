'use client';

import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  FileText,
  User,
  Car,
  CheckCircle2,
  Clock,
  Send,
  QrCode,
  Copy,
  Check,
  Trash2,
  Eye,
} from 'lucide-react';
import { generateWhatsAppLink, generateUPILink } from '../lib/billingEngine';

export default function JobCardDisplay({
  jobCard,
  garageName = 'BolMechanic Garage',
  merchantUpi = 'bolmechanic@upi',
  onSendWhatsApp,
  onRemoveItem,
}) {
  const [showQr, setShowQr] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!jobCard || jobCard.items.length === 0) return null;

  const whatsappLink = generateWhatsAppLink(jobCard);
  const upiLink = generateUPILink(jobCard, merchantUpi);

  const handleCopyUpi = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(upiLink).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-4 slide-up">
      {/* Invoice Header */}
      <div className="flex items-start justify-between pb-3 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-orange-400" />
            <h3 className="text-white font-bold text-base">Digital Job Card</h3>
          </div>
          <p className="text-slate-400 text-[11px] font-mono mt-0.5">
            {jobCard.id} • {garageName}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full font-semibold ${
            jobCard.status === 'sent'
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
          }`}
        >
          {jobCard.status === 'sent' ? (
            <>
              <CheckCircle2 className="w-3 h-3" /> Dispatched
            </>
          ) : (
            <>
              <Clock className="w-3 h-3" /> Draft
            </>
          )}
        </span>
      </div>

      {/* Customer & Vehicle Info */}
      <div className="grid grid-cols-2 gap-2.5 my-3">
        <div className="bg-[#090c12] border border-white/5 rounded-xl p-2.5">
          <p className="text-slate-500 text-[10px] uppercase tracking-wider flex items-center gap-1">
            <User className="w-3 h-3" /> Customer
          </p>
          <p className="text-white text-xs font-semibold mt-0.5">
            {jobCard.customer ? `${jobCard.customer} ji` : 'Walk-in Customer'}
          </p>
        </div>
        <div className="bg-[#090c12] border border-white/5 rounded-xl p-2.5">
          <p className="text-slate-500 text-[10px] uppercase tracking-wider flex items-center gap-1">
            <Car className="w-3 h-3" /> Vehicle
          </p>
          <p className="text-white text-xs font-semibold mt-0.5 truncate">
            {jobCard.vehicle || 'Workshop Vehicle'}
          </p>
        </div>
      </div>

      {/* Itemized Parts & Labour */}
      <div className="space-y-1.5 mb-3">
        <h4 className="text-slate-400 text-[11px] font-semibold uppercase tracking-wider mb-1.5">
          Parts &amp; Labour Breakdown
        </h4>
        {jobCard.items.map((item, index) => (
          <div
            key={index}
            className="flex items-center justify-between py-2 px-3 bg-[#090c12] border border-white/5 rounded-xl group"
          >
            <span className="text-slate-200 text-xs font-medium">{item.name}</span>
            <div className="flex items-center gap-2">
              <span className="text-orange-400 font-bold text-xs tabular-nums font-mono">
                ₹{item.price}
              </span>
              {onRemoveItem && (
                <button
                  type="button"
                  onClick={() => onRemoveItem(index)}
                  title="Remove item"
                  className="text-slate-600 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Total Banner */}
      <div className="flex items-center justify-between py-3 px-4 bg-gradient-to-r from-orange-500/15 to-amber-500/10 border border-orange-500/30 rounded-xl mb-3">
        <div>
          <p className="text-white font-bold text-sm">Grand Total</p>
          <p className="text-[10px] text-slate-400">Inclusive of parts &amp; labour</p>
        </div>
        <span className="text-orange-400 font-extrabold text-2xl tabular-nums font-mono">
          ₹{jobCard.total.toLocaleString('en-IN')}
        </span>
      </div>

      {/* Live Scannable UPI QR Code */}
      <div className="bg-[#090c12] border border-white/10 rounded-xl p-3 mb-3">
        <div className="flex items-center justify-between mb-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
            <QrCode className="w-3.5 h-3.5 text-orange-400" /> Instant UPI Payment QR
          </span>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className="text-[11px] text-slate-400 hover:text-white"
          >
            {showQr ? 'Hide' : 'Show'}
          </button>
        </div>

        {showQr && (
          <div className="flex items-center gap-3 pt-1">
            <div className="bg-white p-2 rounded-lg flex-shrink-0">
              <QRCodeSVG value={upiLink} size={84} level="M" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-200 font-medium">
                Scan to pay <span className="text-orange-400 font-bold">₹{jobCard.total}</span>
              </p>
              <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">{merchantUpi}</p>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="mt-2 inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'UPI Link Copied' : 'Copy UPI URI'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* WhatsApp Preview Toggle */}
      <button
        type="button"
        onClick={() => setShowPreview((v) => !v)}
        className="w-full mb-3 py-2 px-3 rounded-xl bg-[#090c12] hover:bg-white/5 border border-white/10 text-xs text-slate-300 flex items-center justify-center gap-1.5"
      >
        <Eye className="w-3.5 h-3.5 text-emerald-400" />
        {showPreview ? 'Hide WhatsApp Bill Preview' : 'Preview WhatsApp Message'}
      </button>

      {showPreview && (
        <div className="mb-3 p-3 rounded-xl bg-[#0b141a] border border-emerald-500/30 text-xs text-slate-200 font-sans space-y-1">
          <p className="font-bold text-emerald-400">{garageName} — Job Card ({jobCard.id})</p>
          <p>Customer: {jobCard.customer || 'Walk-in'} ji • Vehicle: {jobCard.vehicle || 'N/A'}</p>
          <div className="border-t border-white/10 my-1.5 pt-1.5 space-y-0.5">
            {jobCard.items.map((item, i) => (
              <p key={i}>
                {i + 1}. {item.name}: ₹{item.price}
              </p>
            ))}
          </div>
          <p className="font-bold text-white pt-1">Total Payable: ₹{jobCard.total}</p>
          <p className="text-emerald-300 text-[11px] truncate">UPI: {upiLink}</p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <a
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSendWhatsApp}
          className="whatsapp-btn flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-semibold text-xs"
        >
          <Send className="w-3.5 h-3.5" />
          Send on WhatsApp
        </a>
        <a
          href={upiLink}
          className="upi-btn flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-semibold text-xs"
        >
          <QrCode className="w-3.5 h-3.5" />
          Open UPI App
        </a>
      </div>

      <p className="text-center text-slate-500 text-[10px] mt-3 tabular-nums">
        {new Date(jobCard.timestamp).toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })}
      </p>
    </div>
  );
}
