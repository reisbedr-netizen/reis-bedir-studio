import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, ShieldCheck, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { GameSubmission } from '../types/portal.ts';
import { isHtmlPreviewableFile, isSafePreviewUrl } from '../utils/adminHelpers.ts';

interface SandboxedGamePreviewModalProps {
  game: GameSubmission | null;
  onClose: () => void;
}

export const SandboxedGamePreviewModal: React.FC<SandboxedGamePreviewModalProps> = ({
  game,
  onClose,
}) => {
  const [htmlContent, setHtmlContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!game) {
      setHtmlContent(null);
      setErrorMsg(null);
      return;
    }

    if (game.submissionType === 'file' && isHtmlPreviewableFile(game.fileName)) {
      let active = true;
      setLoading(true);
      setErrorMsg(null);
      authFetch(`/api/games/${game.id}/preview-html`)
        .then(async (res) => {
          const data = await res.json();
          if (!active) return;
          if (!res.ok) {
            setErrorMsg(data.error || 'HTML önizlemesi yüklenemedi.');
          } else {
            setHtmlContent(typeof data.html === 'string' ? data.html : '');
          }
        })
        .catch(() => {
          if (active) setErrorMsg('Önizleme sunucusuna ulaşılamadı.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    setHtmlContent(null);
    setErrorMsg(null);
  }, [game]);

  if (!game) return null;

  const isHtmlFile = game.submissionType === 'file' && isHtmlPreviewableFile(game.fileName);
  const safeExternalUrl = game.submissionType === 'url' && isSafePreviewUrl(game.gameUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${game.gameTitle} güvenli önizleme`}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-4xl bg-[#111A2E] border border-slate-700 rounded-xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-[#0F172A] border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-sky-400 font-medium">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>İzole (Sandbox) Oyun İnceleme Penceresi</span>
            </div>
            <h2 className="text-lg font-bold text-white truncate mt-0.5">
              {game.gameTitle} — {game.firstName} {game.lastName} ({game.grade} · {game.section})
            </h2>
          </div>
          <button
            type="button"
            aria-label="Önizlemeyi kapat"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 flex-1 overflow-y-auto space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">{game.description}</p>

          {isHtmlFile ? (
            <div className="border border-slate-700 rounded-lg overflow-hidden bg-slate-950">
              {loading ? (
                <div className="h-96 flex items-center justify-center gap-2 text-sm text-slate-300">
                  <Loader2 className="w-5 h-5 animate-spin text-sky-400" aria-hidden="true" />
                  <span>HTML oyun dosyası izole ortamda hazırlanıyor...</span>
                </div>
              ) : errorMsg ? (
                <div className="p-6 text-sm text-rose-300">{errorMsg}</div>
              ) : (
                <iframe
                  title={`${game.gameTitle} Sandbox Önizleme`}
                  sandbox="allow-scripts"
                  srcDoc={htmlContent ?? ''}
                  className="w-full h-[460px] bg-white border-0"
                />
              )}
            </div>
          ) : safeExternalUrl ? (
            <div className="p-6 bg-[#0F172A] border border-slate-700 rounded-lg space-y-4">
              <p className="text-sm text-slate-300">
                Bu oyun harici bir platform bağlantısı olarak teslim edilmiştir. Güvenlik amacıyla
                doğrudan doğrulanmış bağlantıyı yeni sekmede açabilirsiniz:
              </p>
              <p className="text-xs font-mono text-sky-300 break-all bg-slate-950 p-3 rounded border border-slate-800">
                {game.gameUrl}
              </p>
              <a
                href={game.gameUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                <span>Harici Oyun Bağlantısını Aç</span>
              </a>
            </div>
          ) : (
            <div className="p-6 bg-[#0F172A] border border-slate-700 rounded-lg space-y-3">
              <p className="text-sm text-slate-300">
                Dosya formatı ({game.fileName || game.engine}) tarayıcıda doğrudan çalıştırılamaz.
                Öğretmen incelemesi için dosyayı bilgisayarınıza indirebilirsiniz.
              </p>
              {game.fileUrl && (
                <a
                  href={game.fileUrl}
                  download={game.fileName}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg"
                >
                  <span>Dosyayı İndir ({game.fileName})</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
