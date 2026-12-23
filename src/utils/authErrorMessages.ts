export function extractFirebaseErrorCode(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const maybeCode = (err as { code?: unknown }).code;
  if (typeof maybeCode === 'string' && maybeCode.trim()) {
    return maybeCode.trim();
  }
  const maybeMessage = (err as { message?: unknown }).message;
  if (typeof maybeMessage === 'string') {
    const match = maybeMessage.match(/auth\/[a-z0-9-]+/i);
    if (match) return match[0].toLowerCase();
  }
  return '';
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-timeout',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported',
  'auth/internal-error',
]);

export function isPopupFallbackError(err: unknown): boolean {
  const code = extractFirebaseErrorCode(err);
  return POPUP_FALLBACK_CODES.has(code);
}

export function formatFirebaseLoginError(err: unknown): string {
  const code = extractFirebaseErrorCode(err);

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Giriş penceresi tamamlanmadan kapatıldı. Devam etmek için lütfen tekrar giriş yapın.';
    case 'auth/popup-blocked':
      return 'Tarayıcınız Google açılır penceresini engelledi. Açılır pencerelere izin verin veya aşağıdaki alternatif giriş yöntemlerinden birini kullanın.';
    case 'auth/popup-timeout':
      return 'Google giriş penceresi yanıt vermedi veya tarayıcı tarafından bekletildi. Aşağıdaki alternatif yöntemlerle giriş yapabilirsiniz.';
    case 'auth/cancelled-popup-request':
      return 'Giriş isteği yenilendiği için önceki pencere iptal edildi. Lütfen tekrar deneyin.';
    case 'auth/unauthorized-domain':
      return 'Bu alan adı Google girişi için yetkili görünmüyor. Lütfen uygulamayı resmi önizleme adresinden açın.';
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/web-storage-unsupported':
      return 'Mevcut tarayıcı veya gömülü pencere ortamı açılır girişi kısıtlıyor. Lütfen uygulamayı yeni sekmede açarak giriş yapın.';
    case 'auth/internal-error':
      return 'Tarayıcı güvenlik ayarları Google giriş penceresini engellemiş olabilir. Yeni sekmede açarak veya yeniden deneyerek giriş yapabilirsiniz.';
    case 'auth/network-request-failed':
      return 'Ağ bağlantısı kurulamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.';
    case 'auth/operation-not-allowed':
      return 'Seçili giriş yöntemi şu anda etkin değil. Google ile giriş veya yönetici ayarlarını kontrol edin.';
    case 'auth/user-disabled':
      return 'Bu hesap yönetici tarafından devre dışı bırakılmış.';
    case 'auth/too-many-requests':
      return 'Çok fazla giriş denemesi yapıldı. Lütfen kısa bir süre bekleyip tekrar deneyin.';
    case 'auth/invalid-email':
      return 'Lütfen geçerli bir e-posta adresi girin.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-posta adresi veya şifre hatalı. Bilgilerinizi kontrol edip tekrar deneyin.';
    case 'auth/email-already-in-use':
      return 'Bu e-posta adresiyle zaten bir hesap kayıtlı. Giriş Yap sekmesini kullanın.';
    case 'auth/weak-password':
      return 'Şifre en az 6 karakter uzunluğunda olmalıdır.';
    default:
      if (err instanceof Error && err.message && !err.message.includes('Firebase:')) {
        return `Giriş yapılamadı: ${err.message}`;
      }
      return code
        ? `Giriş yapılamadı (${code}). Bilgilerinizi veya tarayıcı izinlerini kontrol edip tekrar deneyin.`
        : 'Giriş yapılamadı. Bilgilerinizi veya tarayıcı izinlerini kontrol edip tekrar deneyin.';
  }
}
