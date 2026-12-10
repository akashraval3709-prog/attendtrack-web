import { BellRing, Download, Smartphone, Volume2 } from 'lucide-react';
import { APK_DOWNLOAD_URL } from '../utils/nativeBridge';

export function ApkDownloadCard({ compact = false }: { compact?: boolean }) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-teal-50 border border-indigo-200/80 p-4 space-y-3 shadow-xs">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0 shadow-xs">
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center flex-wrap gap-1.5">
            <h3 className="font-bold text-sm text-[#0F172A]">
              Install AttendTrack Android App (.apk)
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-green-100 text-[#16A34A] text-[10px] font-bold">
              v1.0.2
            </span>
          </div>
          <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
            Get <strong>100% offline daily attendance alarm</strong> with selectable custom sound
            even when internet is OFF &amp; app is closed.
          </p>
        </div>
      </div>

      {!compact && (
        <div className="grid grid-cols-2 gap-2 text-[11px] text-[#475569]">
          <div className="rounded-xl bg-white/90 border border-slate-200/80 px-2.5 py-2 flex items-center gap-1.5">
            <BellRing className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />
            <span className="truncate">Offline Exact Alarm</span>
          </div>
          <div className="rounded-xl bg-white/90 border border-slate-200/80 px-2.5 py-2 flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
            <span className="truncate">8 Custom Sounds</span>
          </div>
        </div>
      )}

      <a
        href={APK_DOWNLOAD_URL}
        download="AttendTrack.apk"
        className="w-full min-h-[44px] rounded-xl bg-[#4F46E5] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-indigo-700 active:scale-[0.99] transition shadow-xs"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Download Android APK</span>
      </a>

      <p className="text-[11px] text-[#475569] leading-relaxed">
        After download, open <strong>AttendTrack.apk</strong> and allow{' '}
        <em>&ldquo;Install unknown apps&rdquo;</em> if prompted. If Google Play Protect shows a
        warning, tap <strong>Install anyway</strong>. Future updates appear automatically inside the
        app.
      </p>
    </div>
  );
}
