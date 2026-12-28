const en = { continue: 'Continue', error: 'The logo could not be loaded.', retry: 'Retry', play: 'Play logo video', alt: 'Company logo', closePreview: 'Close preview' };
type LogoText = typeof en;
const catalogs: Record<string, LogoText> = {
    en,
    de: { continue: 'Weiter', error: 'Das Logo konnte nicht geladen werden.', retry: 'Erneut versuchen', play: 'Logo-Video abspielen', alt: 'Firmenlogo', closePreview: 'Vorschau schließen' },
    es: { continue: 'Continuar', error: 'No se pudo cargar el logo.', retry: 'Reintentar', play: 'Reproducir el video del logo', alt: 'Logo de la empresa', closePreview: 'Cerrar vista previa' },
    fr: { continue: 'Continuer', error: 'Le logo n’a pas pu être chargé.', retry: 'Réessayer', play: 'Lire la vidéo du logo', alt: 'Logo de l’entreprise', closePreview: 'Fermer l’aperçu' },
    it: { continue: 'Continua', error: 'Impossibile caricare il logo.', retry: 'Riprova', play: 'Riproduci il video del logo', alt: 'Logo dell’azienda', closePreview: 'Chiudi anteprima' },
    ja: { continue: '続ける', error: 'ロゴを読み込めませんでした。', retry: '再試行', play: 'ロゴ動画を再生', alt: '企業ロゴ', closePreview: 'プレビューを閉じる' },
    pt: { continue: 'Continuar', error: 'Não foi possível carregar o logo.', retry: 'Tentar novamente', play: 'Reproduzir o vídeo do logo', alt: 'Logo da empresa', closePreview: 'Fechar prévia' },
    ru: { continue: 'Продолжить', error: 'Не удалось загрузить логотип.', retry: 'Повторить', play: 'Воспроизвести видео с логотипом', alt: 'Логотип компании', closePreview: 'Закрыть предпросмотр' },
    uk: { continue: 'Продовжити', error: 'Не вдалося завантажити логотип.', retry: 'Спробувати ще раз', play: 'Відтворити відео з логотипом', alt: 'Логотип компанії', closePreview: 'Закрити попередній перегляд' },
    zh: { continue: '继续', error: '无法加载标志。', retry: '重试', play: '播放标志视频', alt: '企业标志', closePreview: '关闭预览' },
    'zh-TW': { continue: '繼續', error: '無法載入標誌。', retry: '重試', play: '播放標誌影片', alt: '企業標誌', closePreview: '關閉預覽' },
};
export function companyLogoText(language?: string): LogoText {
    const code=(language||'en').replace(/_/g,'-').toLowerCase();
    if(/^zh-(?:tw|hk|hant)(?:-|$)/.test(code))return catalogs['zh-TW'];
    return catalogs[code] || catalogs[code.split('-')[0]] || en;
}
