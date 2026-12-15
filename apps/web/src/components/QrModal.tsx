import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, X } from 'lucide-react';

interface QrModalProps {
  code: string;
  onClose: () => void;
}

export function QrModal({ code, onClose }: QrModalProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const shareUrl = `${window.location.origin}/?party=${code}`;

  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#171410', light: '#f8f5ef' },
    })
      .then(setDataUrl)
      .catch(() => {});
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="card-surface animate-pop w-full max-w-xs rounded-2xl p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm font-medium">邀请好友入座</span>
          <button onClick={onClose} className="text-muted hover:text-[var(--ink)] p-1">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 text-xs text-muted">房间号</div>
        <div className="mb-5 font-mono text-3xl font-semibold tracking-[0.28em] text-[var(--accent)]">
          {code}
        </div>

        <div className="mx-auto mb-5 flex h-48 w-48 items-center justify-center overflow-hidden rounded-xl bg-[#f8f5ef] p-2">
          {dataUrl ? (
            <img src={dataUrl} alt="房间二维码" className="h-full w-full object-contain" />
          ) : (
            <span className="text-xs text-neutral-500">生成中…</span>
          )}
        </div>

        <p className="mb-4 text-xs text-muted">
          线下聚会直接扫码入座，或复制链接发到微信群
        </p>

        <button
          onClick={handleCopy}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? '已复制邀请链接' : '复制邀请链接'}
        </button>
      </div>
    </div>
  );
}
